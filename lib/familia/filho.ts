// Regras puras do cadastro do filho: o login interno (sem e-mail de verdade), a senha provisória e o aviso de "trocar a senha".

export const DOMINIO_INTERNO = 'familia.lev.invalid'
export const MAX_FILHOS = 8
const ALFABETO_DA_SENHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

// "Léo Júnior" -> "leojunior" (até 12 letras e números, sem acento).
export function apelidoDoLogin(nome: string): string {
  const base = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)
  return base || 'filho'
}

// leo.k3x9@familia.lev.invalid. O sufixo (4 letras/números) evita dois filhos com o mesmo login.
export const loginDoFilho = (nome: string, sufixo: string): string => `${apelidoDoLogin(nome)}.${sufixo.toLowerCase()}@${DOMINIO_INTERNO}`

export const ehLoginInterno = (email: string): boolean => email.toLowerCase().endsWith(`@${DOMINIO_INTERNO}`)

// 12 letras e números sem confusão, em três grupos: K7MP-X3QR-9TWD (14 com os traços; passa do mínimo de 10 da senha).
export function senhaDosBytes(bytes: Uint8Array): string {
  const letras = Array.from({ length: 12 }, (_, i) => ALFABETO_DA_SENHA[bytes[i] & 31])
  return [letras.slice(0, 4), letras.slice(4, 8), letras.slice(8, 12)].map((g) => g.join('')).join('-')
}

// Quem tem este aviso (guardado na conta pelo servidor) só consegue abrir a tela de escolher a própria senha.
export const AVISO_TROCAR_SENHA = 'trocar_senha'
export const precisaTrocarSenha = (appMetadata: Record<string, unknown> | null | undefined): boolean => appMetadata?.[AVISO_TROCAR_SENHA] === true
