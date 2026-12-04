import { createHash, randomBytes } from 'node:crypto'
import { ALFABETO_DO_CODIGO, TAMANHO_DO_CODIGO, normalizarCodigo } from './convite'
import { normalizarCodigoDoTablet, TAMANHO_DO_CODIGO_DO_TABLET } from './tablet'

// Só no servidor. O código aparece uma única vez (no link do convite ou na tela do adulto, no caso do tablet); o banco guarda apenas o hash.

export function codigoDosBytes(bytes: Uint8Array): string {
  let r = ''
  for (let i = 0; i < TAMANHO_DO_CODIGO; i++) r += ALFABETO_DO_CODIGO[bytes[i] & 31]
  return r
}

export const gerarCodigo = (): string => codigoDosBytes(randomBytes(TAMANHO_DO_CODIGO))

export const hashDoCodigo = (codigo: string): string => createHash('sha256').update(normalizarCodigo(codigo)).digest('hex')

// Código curto do tablet (8 caracteres, sem traço; a tela mostra "ABCD-EFGH").
export function codigoDoTabletDosBytes(bytes: Uint8Array): string {
  let r = ''
  for (let i = 0; i < TAMANHO_DO_CODIGO_DO_TABLET; i++) r += ALFABETO_DO_CODIGO[bytes[i] & 31]
  return r
}

export const gerarCodigoDoTablet = (): string => codigoDoTabletDosBytes(randomBytes(TAMANHO_DO_CODIGO_DO_TABLET))

export const hashDoCodigoDoTablet = (codigo: string): string => createHash('sha256').update(normalizarCodigoDoTablet(codigo)).digest('hex')

import { senhaDosBytes } from './filho'

export const gerarSenhaProvisoria = (): string => senhaDosBytes(randomBytes(12))
export const gerarSufixoDoLogin = (): string => codigoDosBytes(randomBytes(TAMANHO_DO_CODIGO)).slice(0, 4)

// Tablet: sufixo de 8 letras/números para o login interno e uma senha longa e aleatória (64 caracteres hexadecimais) que ninguém vê nem guarda.
export const gerarSufixoDoTablet = (): string => codigoDoTabletDosBytes(randomBytes(TAMANHO_DO_CODIGO_DO_TABLET))
export const gerarSenhaDoTablet = (): string => randomBytes(32).toString('hex')
