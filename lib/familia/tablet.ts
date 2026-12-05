import { DOMINIO_INTERNO } from './filho'

// Regras puras do tablet da família (sem acesso a banco nem a chaves): código curto de uso único, prazo, limite e o marcador da conta.
// O tablet é um login com papel 'quadro': só lê o Quadro e não usa segundo fator (a única exceção do Levia; veja docs/arquitetura.md).

export const VALIDADE_DO_CODIGO_DO_TABLET_MINUTOS = 10
export const MAX_TABLETS = 3
export const MAX_NOME_DO_TABLET = 30

// 8 letras e números sem os que se confundem (0/O, 1/I): 32^8 = ~1,1 trilhão de combinações, com validade de 10 minutos e uso único.
export const TAMANHO_DO_CODIGO_DO_TABLET = 8
const FORMATO_DO_CODIGO = /^[A-HJ-NP-Z2-9]{8}$/

export type CodigoDoTablet = { id: string; nome: string; expiraEm: string; usadoEm: string | null; revogadoEm: string | null }
export type EstadoDoCodigo = 'ativo' | 'usado' | 'revogado' | 'expirado'

// O adulto lê e digita "ABCD-EFGH"; o servidor guarda e compara sem o traço, em maiúsculas.
export const normalizarCodigoDoTablet = (v: unknown): string => (typeof v === 'string' ? v.replace(/[\s-]/g, '').toUpperCase() : '')
export const codigoDoTabletComFormatoValido = (v: unknown): boolean => FORMATO_DO_CODIGO.test(normalizarCodigoDoTablet(v))
export const formatarCodigoDoTablet = (codigo: string): string => `${codigo.slice(0, 4)}-${codigo.slice(4)}`

export function estadoDoCodigo(c: Pick<CodigoDoTablet, 'expiraEm' | 'usadoEm' | 'revogadoEm'>, agora: Date): EstadoDoCodigo {
  if (c.usadoEm) return 'usado'
  if (c.revogadoEm) return 'revogado'
  return new Date(c.expiraEm).getTime() > agora.getTime() ? 'ativo' : 'expirado'
}

export const prazoDoCodigoDoTablet = (agora: Date): Date => new Date(agora.getTime() + VALIDADE_DO_CODIGO_DO_TABLET_MINUTOS * 60_000)

// "Vale por mais 9 min" / "Vale por menos de 1 min".
export function rotuloDoPrazoDoCodigo(expiraEm: string, agora: Date): string {
  const minutos = Math.floor((new Date(expiraEm).getTime() - agora.getTime()) / 60_000)
  return minutos < 1 ? 'Vale por menos de 1 min' : `Vale por mais ${minutos} min`
}

const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

// O nome é obrigatório: aparece na lista, no botão de desligar e no registro de quem fez o quê.
export function validarNomeDoTablet(v: unknown): { ok: true; valor: string } | { ok: false; erro: string } {
  const nome = limpar(v)
  if (!nome) return { ok: false, erro: 'Dê um nome ao tablet (por exemplo, "Tablet da sala").' }
  if (nome.length > MAX_NOME_DO_TABLET) return { ok: false, erro: `O nome pode ter até ${MAX_NOME_DO_TABLET} letras.` }
  return { ok: true, valor: nome }
}

// Quantos tablets ainda cabem: os já pareados mais os códigos esperando o tablet digitar.
export const vagasDeTablet = (pareados: number, codigosAtivos: number): number => Math.max(0, MAX_TABLETS - pareados - codigosAtivos)

// Login interno do tablet (sem e-mail de verdade): tablet.k3x9m2qp@familia.lev.invalid. A senha é aleatória, só existe durante o pareamento e ninguém a vê.
export const loginDoTablet = (sufixo: string): string => `tablet.${sufixo.toLowerCase()}@${DOMINIO_INTERNO}`

// Marcador guardado na conta pelo servidor (app_metadata não é editável pelo próprio usuário). Quem o tem só abre o Quadro.
export const MARCA_DO_TABLET = 'tablet'
export const ehContaDeTablet = (appMetadata: Record<string, unknown> | null | undefined): boolean => appMetadata?.[MARCA_DO_TABLET] === true

export const textoDoCodigoParaOTablet = (codigoFormatado: string) => `No tablet, abra o Levia e digite o código ${codigoFormatado} (vale ${VALIDADE_DO_CODIGO_DO_TABLET_MINUTOS} minutos e só uma vez).`
