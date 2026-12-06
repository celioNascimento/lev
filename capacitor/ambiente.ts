// Qual endereço o app Android abre, conforme o ambiente. Regras puras (sem rede), para testar fácil.
// Quem escolhe o ambiente é quem roda `npx cap sync`: a configuração é copiada para dentro do app naquela hora.
//  - homologação (padrão): abre o site de homologação (o que está no ar hoje).
//  - produção: exige o endereço público definitivo em LEVIA_URL_PRODUCAO. Não há padrão de propósito:
//    sem ele o comando FALHA, para nunca sair um app de produção apontando para a homologação (nem o contrário).

export const APP_ID = 'com.celionascimento.levia'
export const NOME_DO_APP_ANDROID = 'Levia'
export const URL_HOMOLOGACAO = 'https://lev-mocha.vercel.app'

export type Ambiente = 'homologacao' | 'producao'

export function ambienteDe(env: Record<string, string | undefined>): Ambiente {
  const valor = env.LEVIA_AMBIENTE?.trim().toLowerCase()
  if (valor === undefined || valor === '' || valor === 'homologacao') return 'homologacao'
  if (valor === 'producao') return 'producao'
  throw new Error(`LEVIA_AMBIENTE inválido: "${env.LEVIA_AMBIENTE}". Use "homologacao" ou "producao".`)
}

// Só https, sem barra no fim, sem caminho, sem usuário/senha: o app abre a raiz do site.
export function urlDoSite(bruta: string | undefined, nome: string): string {
  let url: URL
  try {
    url = new URL(bruta ?? '')
  } catch {
    throw new Error(`${nome} precisa ser um endereço completo, como https://levia.exemplo.com.br.`)
  }
  if (url.protocol !== 'https:') throw new Error(`${nome} precisa começar com https://.`)
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error(`${nome} deve ser só o endereço do site, sem caminho, usuário ou parâmetros.`)
  return url.origin
}

export function urlDoAmbiente(env: Record<string, string | undefined>): string {
  return ambienteDe(env) === 'producao' ? urlDoSite(env.LEVIA_URL_PRODUCAO, 'LEVIA_URL_PRODUCAO') : URL_HOMOLOGACAO
}

export function configDoApp(env: Record<string, string | undefined>) {
  const url = urlDoAmbiente(env)
  return {
    appId: APP_ID,
    appName: NOME_DO_APP_ANDROID,
    // O site não é estático (tem servidor), então não há o que empacotar: a pasta abaixo só guarda a página de "sem conexão".
    webDir: 'capacitor/www',
    server: {
      url,
      // Só o site do Levia abre dentro do app; qualquer outro endereço abre no navegador do aparelho.
      allowNavigation: [new URL(url).host],
      cleartext: false,
      androidScheme: 'https',
    },
    android: { allowMixedContent: false },
  }
}
