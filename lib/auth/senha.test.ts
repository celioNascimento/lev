import { describe, expect, it } from 'vitest'
import { validarNovaSenha } from './senha'

describe('validarNovaSenha', () => {
  it('pede a senha', () => expect(validarNovaSenha('', '')).toBe('Digite a nova senha.'))
  it('barra senha curta', () => expect(validarNovaSenha('curta123', 'curta123')).toMatch(/pelo menos 10/))
  it('barra confirmação diferente', () => expect(validarNovaSenha('uma-senha-longa', 'outra-senha-longa')).toMatch(/não são iguais/))
  it('aceita senha longa e confirmada', () => expect(validarNovaSenha('uma-senha-longa', 'uma-senha-longa')).toBeNull())
})
