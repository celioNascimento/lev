// A chave que mantém o cadastro da família FECHADO. Fica nas variáveis de ambiente da Vercel (nunca no código):
// FAMILIA_CADASTRO_ABERTO. Só o valor "sim" abre; ausente, vazia ou qualquer outra coisa = fechado.
// Fechado: as telas de gestão somem e o servidor recusa toda inclusão, convite, pareamento e mudança.

export const NOME_DA_CHAVE = 'FAMILIA_CADASTRO_ABERTO'

export function cadastroAberto(env: Record<string, string | undefined> = process.env): boolean {
  return env[NOME_DA_CHAVE]?.trim().toLowerCase() === 'sim'
}

export const CADASTRO_FECHADO = { ok: false as const, erro: 'O cadastro de pessoas da família ainda não está aberto.' }
