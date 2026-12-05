// Regras puras dos pedidos do titular (LGPD art. 18; PR 5). Sem React e sem banco.
//
// A pessoa abre um pedido em /titular; o encarregado (hoje só o Célio) responde em até 15 dias corridos, pela fila em /titular/fila.
// O Levia ainda não envia e-mail: a resposta aparece dentro de /titular, e a fila só lembra do prazo (nenhuma ação automática).
// Dois direitos não viram pedido, porque a própria tela do Levia já resolve na hora: excluir a conta e retirar a autorização de um banco.

import { CONTROLADOR } from '@/lib/legal/controlador'

export const PRAZO_RESPOSTA_DIAS = CONTROLADOR.prazoRespostaDias
// Quantos pedidos em aberto (aberta ou em andamento) uma pessoa pode ter ao mesmo tempo: evita lotar a fila por engano.
export const MAX_ABERTAS_POR_PESSOA = 5
export const LIMITE_TEXTO = 2000
// Faltando tantos dias ou menos, a fila destaca o pedido.
export const AVISO_PRAZO_DIAS = 3
// Variável de ambiente (só na Vercel e no .env.local) com o id da conta do encarregado no Supabase Auth. Sem ela, ninguém acessa a fila.
export const VARIAVEL_DO_ENCARREGADO = 'LEV_ENCARREGADO_USER_ID'

export type TipoDeSolicitacao = 'acesso' | 'correcao' | 'anonimizacao_bloqueio' | 'portabilidade' | 'compartilhamento' | 'oposicao' | 'outro'

export const TIPOS_DE_SOLICITACAO: { tipo: TipoDeSolicitacao; rotulo: string; ajuda: string }[] = [
  { tipo: 'acesso', rotulo: 'Saber o que o Levia guarda sobre mim', ajuda: 'A cópia dos seus dados você baixa na hora em "Meus dados". Use este pedido para o que ela não traz, como dados da Família.' },
  { tipo: 'correcao', rotulo: 'Corrigir um dado', ajuda: 'O seu nome e o seu aniversário você muda na hora em "Meu perfil". Use este pedido para o resto.' },
  { tipo: 'anonimizacao_bloqueio', rotulo: 'Anonimizar ou bloquear dados', ajuda: 'Diga quais dados e por quê.' },
  { tipo: 'portabilidade', rotulo: 'Levar meus dados para outro serviço', ajuda: 'O arquivo de "Meus dados" já vem em JSON. Conte o que mais você precisa.' },
  { tipo: 'compartilhamento', rotulo: 'Saber com quem meus dados foram compartilhados', ajuda: 'Os serviços que ajudam o Levia estão na Política de Privacidade.' },
  { tipo: 'oposicao', rotulo: 'Me opor a um tratamento', ajuda: 'Diga qual tratamento e o motivo.' },
  { tipo: 'outro', rotulo: 'Outro assunto de privacidade', ajuda: 'Conte o que você precisa.' },
]

const TIPOS_VALIDOS = new Set<string>(TIPOS_DE_SOLICITACAO.map((t) => t.tipo))
export const rotuloDoTipo = (tipo: string): string => TIPOS_DE_SOLICITACAO.find((t) => t.tipo === tipo)?.rotulo ?? 'Pedido'

// O que a pessoa quer resolver e que NÃO vira pedido: a tela do Levia faz na hora.
export const ORIENTACOES_SEM_PEDIDO: { rotulo: string; texto: string; href: string; link: string }[] = [
  { rotulo: 'Excluir minha conta', texto: 'Você pede a exclusão direto na tela, com 30 dias para desistir.', href: '/excluir-conta', link: 'Ir para a exclusão' },
  { rotulo: 'Retirar a autorização de um banco', texto: 'Cada banco conectado tem o botão de retirar a autorização, e a leitura para na hora.', href: '/contas/configuracoes/adicionar-banco', link: 'Ver meus bancos' },
]

export type EstadoDaSolicitacao = 'aberta' | 'em_andamento' | 'atendida' | 'negada'
export const ROTULO_DO_ESTADO: Record<EstadoDaSolicitacao, string> = {
  aberta: 'Recebido',
  em_andamento: 'Em andamento',
  atendida: 'Atendido',
  negada: 'Não foi possível atender',
}
export const estaEmAberto = (estado: string): boolean => estado === 'aberta' || estado === 'em_andamento'

const DIA_MS = 24 * 60 * 60 * 1000

// Prazo em dias corridos a partir do pedido.
export const prazoDaSolicitacao = (agora: Date, dias: number = PRAZO_RESPOSTA_DIAS): Date => new Date(agora.getTime() + dias * DIA_MS)

// Dias até o prazo (arredonda para cima). Zero ou negativo = no dia ou vencido.
export function diasParaOPrazo(prazoEm: string | Date, agora: Date): number {
  const fim = typeof prazoEm === 'string' ? new Date(prazoEm) : prazoEm
  if (Number.isNaN(fim.getTime())) return 0
  return Math.ceil((fim.getTime() - agora.getTime()) / DIA_MS)
}

export type SituacaoDoPrazo = 'no_prazo' | 'vence_em_breve' | 'vencido'
export function situacaoDoPrazo(prazoEm: string | Date, agora: Date): SituacaoDoPrazo {
  const fim = typeof prazoEm === 'string' ? new Date(prazoEm) : prazoEm
  if (fim.getTime() < agora.getTime()) return 'vencido'
  return diasParaOPrazo(fim, agora) <= AVISO_PRAZO_DIAS ? 'vence_em_breve' : 'no_prazo'
}

// Dia/mês/ano no fuso do Brasil, para a tela e os testes darem o mesmo resultado em qualquer servidor.
export const dataCurta = (iso: string): string => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

export const ERRO_SOLICITACAO_SESSAO = 'Sua sessão expirou. Entre de novo.'
export const ERRO_SOLICITACAO_SO_ADULTO = 'Só um adulto pode abrir um pedido. Peça a um adulto da sua família.'
export const ERRO_SOLICITACAO_TIPO = 'Escolha o tipo de pedido.'
export const ERRO_SOLICITACAO_VAZIA = 'Conte o que você precisa.'
export const ERRO_SOLICITACAO_LONGA = `O texto pode ter até ${LIMITE_TEXTO} caracteres.`
export const ERRO_SOLICITACAO_LIMITE = `Você já tem ${MAX_ABERTAS_POR_PESSOA} pedidos em aberto. Espere a resposta de algum antes de abrir outro.`
export const ERRO_SOLICITACAO_TITULAR = 'Só dá para pedir em nome de um filho da sua família.'
export const ERRO_FILA_NEGADA = 'Só o encarregado pode responder os pedidos.'
export const ERRO_RESPOSTA_ESTADO = 'Escolha a situação do pedido.'
export const ERRO_RESPOSTA_VAZIA = 'Escreva a resposta para a pessoa.'
export const ERRO_RESPOSTA_NAO_ACHEI = 'Não encontrei esse pedido.'
export const ERRO_RESPOSTA_JA_FINAL = 'Esse pedido já foi respondido e não pode mudar.'

export type PedidoValidado = { tipo: TipoDeSolicitacao; descricao: string; emNomeDe: string | null }
export type EntradaDoPedido = { tipo: unknown; descricao: unknown; emNomeDe?: unknown }

export function validarPedido(entrada: EntradaDoPedido): { ok: true; dados: PedidoValidado } | { ok: false; erro: string } {
  if (typeof entrada.tipo !== 'string' || !TIPOS_VALIDOS.has(entrada.tipo)) return { ok: false, erro: ERRO_SOLICITACAO_TIPO }
  const descricao = typeof entrada.descricao === 'string' ? entrada.descricao.trim() : ''
  if (descricao === '') return { ok: false, erro: ERRO_SOLICITACAO_VAZIA }
  if (descricao.length > LIMITE_TEXTO) return { ok: false, erro: ERRO_SOLICITACAO_LONGA }
  const emNomeDe = typeof entrada.emNomeDe === 'string' && entrada.emNomeDe.trim() !== '' ? entrada.emNomeDe.trim() : null
  return { ok: true, dados: { tipo: entrada.tipo as TipoDeSolicitacao, descricao, emNomeDe } }
}

export type EstadoDeResposta = 'em_andamento' | 'atendida' | 'negada'
export type RespostaValidada = { id: string; estado: EstadoDeResposta; resposta: string | null }
export type EntradaDaResposta = { id: unknown; estado: unknown; resposta: unknown }

export function validarResposta(entrada: EntradaDaResposta): { ok: true; dados: RespostaValidada } | { ok: false; erro: string } {
  if (typeof entrada.id !== 'string' || entrada.id.trim() === '') return { ok: false, erro: ERRO_RESPOSTA_NAO_ACHEI }
  if (entrada.estado !== 'em_andamento' && entrada.estado !== 'atendida' && entrada.estado !== 'negada') return { ok: false, erro: ERRO_RESPOSTA_ESTADO }
  const texto = typeof entrada.resposta === 'string' ? entrada.resposta.trim() : ''
  if (texto.length > LIMITE_TEXTO) return { ok: false, erro: ERRO_SOLICITACAO_LONGA }
  // Resposta final (atendida ou negada) sempre leva texto; "em andamento" pode ser só a mudança de situação.
  if (entrada.estado !== 'em_andamento' && texto === '') return { ok: false, erro: ERRO_RESPOSTA_VAZIA }
  return { ok: true, dados: { id: entrada.id.trim(), estado: entrada.estado, resposta: texto === '' ? null : texto } }
}

// Só a conta cujo id está na variável de ambiente é o encarregado. Sem a variável, ninguém é.
export function ehEncarregado(usuarioId: string, env: Record<string, string | undefined> = process.env): boolean {
  const id = env[VARIAVEL_DO_ENCARREGADO]?.trim()
  return !!id && id === usuarioId
}

type ComPrazo = { estado: string; prazoEm: string; respondidaEm: string | null }

// Fila do encarregado: o que está em aberto primeiro, do prazo mais curto para o mais longo; depois os respondidos, o mais recente primeiro.
export function ordenarFila<T extends ComPrazo>(pedidos: T[]): T[] {
  return [...pedidos].sort((a, b) => {
    const aa = estaEmAberto(a.estado)
    const bb = estaEmAberto(b.estado)
    if (aa !== bb) return aa ? -1 : 1
    if (aa) return a.prazoEm.localeCompare(b.prazoEm)
    return (b.respondidaEm ?? '').localeCompare(a.respondidaEm ?? '')
  })
}

export const TEXTO_SOLICITACOES = {
  prazo: `Respondemos em até ${PRAZO_RESPOSTA_DIAS} dias corridos. A resposta aparece nesta tela.`,
  filho: 'Pedidos sobre os dados de um filho são feitos por um adulto responsável. Peça a um adulto da sua família.',
  semFilhos: 'Este pedido é sobre os seus dados.',
} as const
