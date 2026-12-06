import { describe, expect, it } from 'vitest'
import { ERRO_APARELHO_NOME, MAX_MODELO, fraseDoAviso, ehUuid, precisaGravarAcesso, podeRevogar, revogadoExpirou, sessaoIdDoToken, validarAparelho } from './aparelhos'

const SESSAO = '3f2b8c1e-9d4a-4b6e-8a21-5c7d9e0f1a2b'
const token = (claims: object) => `cab.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.ass`

describe('validarAparelho', () => {
  it('aceita nome e modelo, e limpa espaços e quebras de linha', () => {
    expect(validarAparelho({ nome: '  Celular\ndo   Célio ', modelo: ' Pixel 8 ' })).toEqual({ ok: true, dados: { nome: 'Celular do Célio', modelo: 'Pixel 8' } })
  })
  it('modelo é opcional', () => {
    expect(validarAparelho({ nome: 'Tablet' })).toEqual({ ok: true, dados: { nome: 'Tablet', modelo: null } })
  })
  it('corta o modelo grande em vez de recusar', () => {
    const r = validarAparelho({ nome: 'A', modelo: 'x'.repeat(200) })
    expect(r.ok && r.dados.modelo?.length).toBe(MAX_MODELO)
  })
  it('recusa nome vazio, só com marcas invisíveis, grande demais ou que não é texto', () => {
    for (const nome of ['', '   ', '​‮', 'x'.repeat(41), 42, null, undefined]) {
      expect(validarAparelho({ nome })).toEqual({ ok: false, erro: ERRO_APARELHO_NOME })
    }
  })
})

describe('sessaoIdDoToken', () => {
  it('lê o session_id do token', () => expect(sessaoIdDoToken(token({ session_id: SESSAO }))).toBe(SESSAO))
  it('sem claim, com formato errado ou token quebrado: nulo', () => {
    expect(sessaoIdDoToken(token({}))).toBeNull()
    expect(sessaoIdDoToken(token({ session_id: "1' or '1'='1" }))).toBeNull()
    expect(sessaoIdDoToken('abc')).toBeNull()
    expect(sessaoIdDoToken('a.%%%.c')).toBeNull()
  })
  it('ehUuid só aceita uuid', () => {
    expect(ehUuid(SESSAO)).toBe(true)
    expect(ehUuid('nao-e-uuid')).toBe(false)
    expect(ehUuid(1)).toBe(false)
  })
})

describe('podeRevogar', () => {
  const familia = new Set(['filho1', 'adulto2'])
  it('cada um desconecta o próprio aparelho, qualquer que seja o papel', () => {
    for (const papel of ['adulto', 'filho', 'quadro', null] as const) expect(podeRevogar({ userId: 'x', papel }, { userId: 'x', papel }, new Set())).toBe(true)
  })
  it('adulto desconecta o de filho e o de outro adulto da família', () => {
    expect(podeRevogar({ userId: 'a1', papel: 'adulto' }, { userId: 'filho1', papel: 'filho' }, familia)).toBe(true)
    expect(podeRevogar({ userId: 'a1', papel: 'adulto' }, { userId: 'adulto2', papel: 'adulto' }, familia)).toBe(true)
  })
  it('adulto não mexe no aparelho de quem é de fora da família', () => {
    expect(podeRevogar({ userId: 'a1', papel: 'adulto' }, { userId: 'estranho', papel: 'adulto' }, familia)).toBe(false)
  })
  it('filho, tablet e quem não tem papel só mexem nos próprios', () => {
    for (const papel of ['filho', 'quadro', null] as const) expect(podeRevogar({ userId: 'f', papel }, { userId: 'adulto2', papel: 'adulto' }, familia)).toBe(false)
  })
})

describe('tempo', () => {
  const agora = new Date('2026-12-09T12:00:00Z')
  it('revogado expira depois de 30 dias', () => {
    expect(revogadoExpirou('2026-11-09T12:00:00Z', agora)).toBe(false)
    expect(revogadoExpirou('2026-11-09T11:59:00Z', agora)).toBe(true)
  })
  it('último acesso só é regravado depois de 10 minutos', () => {
    expect(precisaGravarAcesso('2026-12-09T11:55:00Z', agora)).toBe(false)
    expect(precisaGravarAcesso('2026-12-09T11:50:00Z', agora)).toBe(true)
  })
})

describe('fraseDoAviso', () => {
  it('diz quem desconectou, ou "alguém da família" se a conta foi apagada', () => {
    expect(fraseDoAviso('Ana', 'Celular')).toBe('O aparelho "Celular" foi desconectado por Ana.')
    expect(fraseDoAviso(null, 'Celular')).toBe('O aparelho "Celular" foi desconectado por alguém da família.')
  })
})
