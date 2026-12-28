// Regra de quais telas cada pessoa pode abrir, conforme o estágio do login.
// Pura, para poder testar sem navegador.
//
// Estágios:
//  - sem login            -> só /entrar (e /convite/<código> e /tablet, que abrem sem conta)
//  - senha provisória (filho recém-cadastrado) -> só /seguranca/primeira-senha
//  - tablet pareado (papel quadro) -> só o Quadro (/quadro...), sem segundo fator: é a ÚNICA exceção da regra abaixo
//  - senha ok, sem aparelho cadastrado -> só /seguranca/configurar (cadastrar o 1º aparelho)
//  - senha ok, com aparelho, sem código -> só /verificar
//  - senha + código (aal2), com exclusão da conta pedida (carência) -> só /excluir-conta, /meus-dados, /titular e os textos legais
//  - senha + código (aal2), sem aceitar a versão atual dos textos legais -> só /aceite
//  - senha + código (aal2) -> tudo, menos /entrar, /verificar, /aceite e /tablet

export type EstadoDeAcesso = {
  logado: boolean
  // Nível de segurança da sessão: aal1 = só senha; aal2 = senha + código.
  nivel: 'aal1' | 'aal2' | null
  temAparelho: boolean
  // Conta criada por um adulto (filho) com senha provisória: antes de tudo, escolher a própria senha.
  precisaTrocarSenha?: boolean
  // Conta de tablet (marcada pelo servidor ao parear): só lê o Quadro e não usa segundo fator.
  tablet?: boolean
  // Ainda não aceitou a versão atual dos Termos e da Política (LGPD). Marca lida da conta; o tablet nunca precisa.
  precisaAceitar?: boolean
  // A pessoa pediu a exclusão da conta e está nos 30 dias de carência: só abre a tela de exclusão (para cancelar), os textos, "Meus dados" e os pedidos do titular.
  exclusaoAgendada?: boolean
}

export type DecisaoDeRota = { tipo: 'seguir' } | { tipo: 'redirecionar'; para: string }

const ENTRAR = '/entrar'
const VERIFICAR = '/verificar'
const CONFIGURAR = '/seguranca/configurar'
const CONVITE = '/convite/'
const PRIMEIRA_SENHA = '/seguranca/primeira-senha'
const TABLET = '/tablet'
const QUADRO = '/quadro'
const ACEITE = '/aceite'
const EXCLUIR_CONTA = '/excluir-conta'
// Na carência a pessoa ainda pode baixar a cópia dos dados (a tela e o arquivo) e abrir pedidos do titular: o direito de pedir não depende da conta estar ativa.
const ABERTAS_NA_CARENCIA = [EXCLUIR_CONTA, '/meus-dados', '/api/meus-dados', '/titular']

function seguir(): DecisaoDeRota {
  return { tipo: 'seguir' }
}
function ir(para: string): DecisaoDeRota {
  return { tipo: 'redirecionar', para }
}

// /quadro e o que vem depois dele (/quadro/compras...), mas não nomes parecidos (/quadrofalso).
const dentroDoQuadro = (caminho: string): boolean => caminho === QUADRO || caminho.startsWith(`${QUADRO}/`)

// Política de Privacidade, Termos de Uso e "Como excluir a conta" (a loja de aplicativos exige esse endereço público), mais /versao, que só diz qual commit está no ar: abrem para qualquer pessoa, em qualquer estágio do login (inclusive sem conta),
// porque é preciso poder ler antes de aceitar. Só os dois caminhos exatos (a barra no fim não conta).
const PAGINAS_PUBLICAS = ['/privacidade', '/termos', '/versao', '/como-excluir-conta']

export function decidirRota(caminho: string, estado: EstadoDeAcesso): DecisaoDeRota {
  if (PAGINAS_PUBLICAS.includes(caminho.replace(/\/$/, ''))) return seguir()

  // O convite de adulto e o pareamento do tablet abrem sem login (quem usa ainda não tem sessão). O servidor confere o código e a chave de abertura.
  if (!estado.logado) return caminho === ENTRAR || caminho === TABLET || caminho.startsWith(CONVITE) ? seguir() : ir(ENTRAR)

  // Tablet pareado: só o Quadro, em qualquer nível de login (não tem como cadastrar segundo fator). O resto manda de volta ao Quadro.
  if (estado.tablet) return dentroDoQuadro(caminho) ? seguir() : ir(QUADRO)

  // Senha provisória: só a tela de escolher a própria senha abre, em qualquer estágio do login.
  if (estado.precisaTrocarSenha) return caminho === PRIMEIRA_SENHA ? seguir() : ir(PRIMEIRA_SENHA)

  if (estado.nivel !== 'aal2') {
    const destino = estado.temAparelho ? VERIFICAR : CONFIGURAR
    return caminho === destino ? seguir() : ir(destino)
  }

  // Exclusão da conta pedida: a conta está suspensa, só a tela de exclusão (e a cópia dos dados) abre.
  if (estado.exclusaoAgendada) return ABERTAS_NA_CARENCIA.includes(caminho.replace(/\/$/, '')) ? seguir() : ir(EXCLUIR_CONTA)

  // Falta aceitar a versão atual dos Termos e da Política: só a tela de aceite abre (as páginas dos textos já abrem em qualquer estágio).
  if (estado.precisaAceitar) return caminho === ACEITE ? seguir() : ir(ACEITE)

  // Senha + código: não faz sentido voltar às telas de passagem nem parear um tablet por cima de uma conta de adulto.
  if (caminho === ENTRAR || caminho === VERIFICAR || caminho === PRIMEIRA_SENHA || caminho === TABLET || caminho === ACEITE) return ir('/')
  return seguir()
}

// Rotas que se protegem sozinhas e por isso NÃO passam pela barreira de login: quem chama não tem cookies.
//  - /api/cron/: o agendador da Vercel (sem sessão). Toda rota nova ali precisa conferir o CRON_SECRET por conta própria.
//  - /api/widget e /api/widget/aparelho: o widget do Android, que manda o token da sessão própria dele em "Authorization: Bearer".
//    A rota confere o token com o Supabase e aplica a mesma decisão de acesso do app (decidirRota) antes de ler qualquer dado.
//  - /api/muse/: o Muse (agente da Meta), só leitura, com a chave pessoal em "Authorization: Bearer". Cada rota confere a chave por conta própria;
//    /api/muse/openapi é o documento da integração e não tem dado de ninguém.
//  - /api/mcp e /api/mcp/recurso: o conector do Claude (servidor MCP), com o token OAuth em "Authorization: Bearer". A rota confere o token
//    e a conexão aprovada no Levia por conta própria; /api/mcp/recurso só diz onde fazer login e não tem dado de ninguém.
export function rotaComSegredoProprio(caminho: string): boolean {
  return caminho.startsWith('/api/cron/') || caminho === '/api/widget' || caminho === '/api/widget/aparelho' || caminho.startsWith('/api/muse/') || caminho === '/api/mcp' || caminho === '/api/mcp/recurso'
}
