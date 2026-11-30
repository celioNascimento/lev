// Evita que um botão fique em "Salvando…" para sempre quando a conexão cai ou o servidor não responde.
// Função pura de tempo: nada de React nem de rede aqui.

export const LIMITE_ENVIO_MS = 30_000

export const MENSAGEM_FALHA_ENVIO = 'Não foi possível salvar agora. Confira a conexão e tente de novo.'
export const MENSAGEM_SEM_RESPOSTA = 'Está demorando mais que o normal e talvez já tenha salvado. Atualize a tela e confira antes de tentar de novo.'

export class SemResposta extends Error {
  constructor() {
    super('sem resposta do servidor')
  }
}

// Espera a promessa, mas desiste (com SemResposta) se passar do limite.
export function comLimite<T>(promessa: Promise<T>, ms: number = LIMITE_ENVIO_MS): Promise<T> {
  let relogio: ReturnType<typeof setTimeout> | undefined
  const estouro = new Promise<never>((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new SemResposta()), ms)
  })
  return Promise.race([promessa, estouro]).finally(() => clearTimeout(relogio))
}

// Texto para a pessoa, conforme o que deu errado (falha de rede x servidor que não respondeu).
export const mensagemDeFalha = (erro: unknown): string => (erro instanceof SemResposta ? MENSAGEM_SEM_RESPOSTA : MENSAGEM_FALHA_ENVIO)
