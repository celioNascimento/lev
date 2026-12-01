// Regras da nova senha, antes de falar com o servidor. Mensagens em português simples.
// O Supabase ainda pode recusar uma senha fraca; aqui só se barra o óbvio.

export const TAMANHO_MINIMO_SENHA = 10

export function validarNovaSenha(nova: string, confirmacao: string): string | null {
  if (!nova) return 'Digite a nova senha.'
  if (nova.length < TAMANHO_MINIMO_SENHA) return `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`
  if (nova !== confirmacao) return 'As duas senhas não são iguais. Confira e tente de novo.'
  return null
}
