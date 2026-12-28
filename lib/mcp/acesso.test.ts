import { describe, expect, it } from 'vitest'
import { TEXTO_DA_RECUSA, podeAtender, type SituacaoDaPessoa } from './acesso'

const ok: SituacaoDaPessoa = {
  papel: 'adulto',
  nivel: 'aal2',
  casaId: 'casa-1',
  ehTablet: false,
  precisaTrocarSenha: false,
  precisaAceitarTermos: false,
  exclusaoAgendada: false,
  conexaoAtiva: true,
}

describe('quem o conector atende', () => {
  it('adulto com código, termos em dia e casa Família', () => {
    expect(podeAtender(ok)).toEqual({ ok: true, casaId: 'casa-1' })
  })
  it('conexão desligada recusa antes de tudo', () => {
    expect(podeAtender({ ...ok, conexaoAtiva: false })).toEqual({ ok: false, motivo: 'sem-conexao' })
  })
  it('sem o 2º fator recusa', () => {
    for (const nivel of ['aal1', null, undefined] as const) expect(podeAtender({ ...ok, nivel })).toEqual({ ok: false, motivo: 'sem-segundo-fator' })
  })
  it('filho, tablet e papel desconhecido recusam', () => {
    for (const papel of ['filho', 'quadro', null, undefined] as const) expect(podeAtender({ ...ok, papel })).toEqual({ ok: false, motivo: 'nao-adulto' })
    expect(podeAtender({ ...ok, ehTablet: true })).toEqual({ ok: false, motivo: 'nao-adulto' })
  })
  it('senha provisória, termos ou exclusão agendada recusam', () => {
    expect(podeAtender({ ...ok, precisaTrocarSenha: true })).toEqual({ ok: false, motivo: 'conta-pendente' })
    expect(podeAtender({ ...ok, precisaAceitarTermos: true })).toEqual({ ok: false, motivo: 'conta-pendente' })
    expect(podeAtender({ ...ok, exclusaoAgendada: true })).toEqual({ ok: false, motivo: 'conta-pendente' })
  })
  it('sem casa recusa', () => {
    for (const casaId of ['', null, undefined]) expect(podeAtender({ ...ok, casaId })).toEqual({ ok: false, motivo: 'sem-casa' })
  })
  it('valor estranho em vez de booleano recusa (falha fechada)', () => {
    const estranho = { ...ok, ehTablet: 'nao' as unknown as boolean, exclusaoAgendada: undefined as unknown as boolean }
    expect(podeAtender(estranho).ok).toBe(false)
  })
  it('todo motivo tem texto, sem dado da pessoa', () => {
    for (const texto of Object.values(TEXTO_DA_RECUSA)) {
      expect(texto.length).toBeGreaterThan(10)
      expect(texto).not.toMatch(/casa-1|@/)
    }
  })
})
