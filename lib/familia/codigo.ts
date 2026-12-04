import { createHash, randomBytes } from 'node:crypto'
import { ALFABETO_DO_CODIGO, TAMANHO_DO_CODIGO, normalizarCodigo } from './convite'

// Só no servidor. O código aparece uma única vez (no link); o banco guarda apenas o hash.

export function codigoDosBytes(bytes: Uint8Array): string {
  let r = ''
  for (let i = 0; i < TAMANHO_DO_CODIGO; i++) r += ALFABETO_DO_CODIGO[bytes[i] & 31]
  return r
}

export const gerarCodigo = (): string => codigoDosBytes(randomBytes(TAMANHO_DO_CODIGO))

export const hashDoCodigo = (codigo: string): string => createHash('sha256').update(normalizarCodigo(codigo)).digest('hex')

import { senhaDosBytes } from './filho'

export const gerarSenhaProvisoria = (): string => senhaDosBytes(randomBytes(12))
export const gerarSufixoDoLogin = (): string => codigoDosBytes(randomBytes(TAMANHO_DO_CODIGO)).slice(0, 4)
