import { describe, expect, it } from 'vitest'
import { CAMPOS_VAZIOS, camposParaEntrada, fichaParaCampos } from './ficha-form'
import { validarFicha, FICHA_VAZIA_ABERTA, FICHA_VAZIA_SENSIVEL } from './ficha-filho'

describe('ficha-form', () => {
  it('sem ficha, todos os campos vazios', () => {
    expect(fichaParaCampos(null)).toEqual(CAMPOS_VAZIOS)
  })
  it('nulos viram texto vazio e voltam como entrada que o servidor aceita', () => {
    const c = fichaParaCampos({ aberta: { ...FICHA_VAZIA_ABERTA, apelido: 'Mig', turno: 'tarde' }, sensivel: { ...FICHA_VAZIA_SENSIVEL, tipoSanguineo: 'O+', memorias: 'x' }, saudeLiberada: true })
    expect(c).toMatchObject({ apelido: 'Mig', turno: 'tarde', tipoSanguineo: 'O+', memorias: 'x', escola: '', saudeLiberada: true })
    const v = validarFicha(camposParaEntrada(c))
    expect(v).toMatchObject({ ok: true, aberta: { apelido: 'Mig', escola: null, turno: 'tarde' }, sensivel: { tipoSanguineo: 'O+', alergias: null } })
  })
  it('a ficha vazia da tela é aceita pelo servidor (tudo nulo)', () => {
    expect(validarFicha(camposParaEntrada(CAMPOS_VAZIOS))).toMatchObject({ ok: true })
  })
})
