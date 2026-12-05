import { TAMANHO_MINIMO_SENHA, validarNovaSenha } from '@/lib/auth/senha'

// Regras puras do convite de adulto (sem acesso a banco nem a chaves): prazo, estado, validação e os textos do link.

export const VALIDADE_DO_CONVITE_HORAS = 48
export const MAX_CONVITES_ATIVOS = 10
export const MAX_NOME = 30

// 20 letras e números sem os que se confundem (0/O, 1/I): 32^20 combinações, impossível de adivinhar.
export const ALFABETO_DO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const TAMANHO_DO_CODIGO = 20
const FORMATO_DO_CODIGO = /^[A-HJ-NP-Z2-9]{20}$/
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type Convite = { id: string; nome: string; expiraEm: string; usadoEm: string | null; revogadoEm: string | null; criadoEm: string }
export type EstadoDoConvite = 'ativo' | 'usado' | 'revogado' | 'expirado'

export function estadoDoConvite(c: Pick<Convite, 'expiraEm' | 'usadoEm' | 'revogadoEm'>, agora: Date): EstadoDoConvite {
  if (c.usadoEm) return 'usado'
  if (c.revogadoEm) return 'revogado'
  return new Date(c.expiraEm).getTime() > agora.getTime() ? 'ativo' : 'expirado'
}

export const prazoDoConvite = (agora: Date): Date => new Date(agora.getTime() + VALIDADE_DO_CONVITE_HORAS * 3_600_000)

// "Vale por mais 47 h" / "Vale por menos de 1 h".
export function rotuloDoPrazo(expiraEm: string, agora: Date): string {
  const horas = Math.floor((new Date(expiraEm).getTime() - agora.getTime()) / 3_600_000)
  return horas < 1 ? 'Vale por menos de 1 h' : `Vale por mais ${horas} h`
}

export const normalizarCodigo = (v: unknown): string => (typeof v === 'string' ? v.trim().toUpperCase() : '')
export const codigoComFormatoValido = (v: unknown): boolean => FORMATO_DO_CODIGO.test(normalizarCodigo(v))

const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

export function validarNomeDoConvidado(v: unknown): { ok: true; valor: string } | { ok: false; erro: string } {
  const nome = limpar(v)
  if (!nome) return { ok: false, erro: 'Escreva o nome de quem vai receber o convite.' }
  if (nome.length > MAX_NOME) return { ok: false, erro: `O nome pode ter até ${MAX_NOME} letras.` }
  return { ok: true, valor: nome }
}

export type DadosDoAceite = { nome: string; email: string; senha: string }

export function validarAceite(e: { nome: unknown; email: unknown; senha: unknown; confirmacao: unknown }): { ok: true; valor: DadosDoAceite } | { ok: false; erro: string } {
  const nome = validarNomeDoConvidado(e.nome)
  if (!nome.ok) return { ok: false, erro: 'Escreva o seu nome.' }
  const email = typeof e.email === 'string' ? e.email.trim().toLowerCase() : ''
  if (!email) return { ok: false, erro: 'Digite o seu e-mail.' }
  if (!FORMATO_EMAIL.test(email) || email.length > 120) return { ok: false, erro: 'Esse e-mail não parece correto. Confira e tente de novo.' }
  const senha = typeof e.senha === 'string' ? e.senha : ''
  const confirmacao = typeof e.confirmacao === 'string' ? e.confirmacao : ''
  const erroSenha = validarNovaSenha(senha, confirmacao)
  if (erroSenha) return { ok: false, erro: erroSenha }
  return { ok: true, valor: { nome: nome.valor, email, senha } }
}

export const linkDoConvite = (origem: string, codigo: string) => `${origem.replace(/\/+$/, '')}/convite/${codigo}`

export const textoParaWhatsapp = (nome: string, link: string) =>
  `Oi, ${nome}! Te convidei para a nossa família no Levia. Abra o link, escolha a sua senha e siga os passos (o link vale 48 horas e só pode ser usado uma vez): ${link}`

export { TAMANHO_MINIMO_SENHA }
