import { describe, expect, it, vi } from 'vitest'
import { hashDoCodigo } from '@/lib/familia/codigo'
import type { Convite } from '@/lib/familia/convite'
import type { ContextoGestao } from './familia-gestao'
import { aceitarConvite, cancelarConvite, consultarConvite, criarConvite, lerConvitesAtivos, type ConviteRepo } from './familia-convite'

const AGORA = new Date('2026-12-04T12:00:00Z')
const CODIGO = 'ABCDEFGHJKLMNPQRSTUV'
const ID = '00000000-0000-4000-8000-000000000001'
const GESTOR: ContextoGestao = { casaId: 'c', papel: 'adulto', podeGerir: true }

function repo(o: { aberto?: boolean; ctx?: ContextoGestao | null; ativos?: number; reserva?: boolean; usuario?: Awaited<ReturnType<ConviteRepo['criarUsuario']>>; concluirFalha?: boolean; aceiteFalha?: boolean } = {}): ConviteRepo {
  return {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.ctx === undefined ? GESTOR : o.ctx),
    contarAtivos: async () => o.ativos ?? 0,
    criar: vi.fn(async () => {}),
    listar: async () => [] as Convite[],
    revogar: vi.fn(async () => true),
    consultar: async () => ({ id: ID, casaId: 'c', nome: 'Ana', expiraEm: '2026-12-06T12:00:00Z', usadoEm: null, revogadoEm: null }),
    reservar: vi.fn(async () => (o.reserva === false ? null : { id: ID, casaId: 'c', nome: 'Ana' })),
    liberar: vi.fn(async () => {}),
    criarUsuario: vi.fn(async () => o.usuario ?? { userId: 'novo' }),
    apagarUsuario: vi.fn(async () => {}),
    registrarAceite: vi.fn(async () => { if (o.aceiteFalha) throw new Error('x') }),
    concluir: vi.fn(async () => { if (o.concluirFalha) throw new Error('x') }),
  }
}
const aceite = { codigo: CODIGO, nome: 'Ana', email: 'ana@exemplo.com', senha: 'senha-bem-longa', confirmacao: 'senha-bem-longa', aceite: true }

describe('criarConvite', () => {
  it('cria com o hash do código e prazo de 48 h, e devolve o código uma vez', async () => {
    const r = repo()
    const x = await criarConvite(r, 'g', { nome: 'Ana' }, AGORA, () => CODIGO)
    expect(x).toEqual({ ok: true, codigo: CODIGO, expiraEm: '2026-12-06T12:00:00.000Z' })
    expect(r.criar).toHaveBeenCalledWith('c', 'g', hashDoCodigo(CODIGO), 'Ana', new Date('2026-12-06T12:00:00Z'))
  })
  it('chave fechada ou sem permissão: não cria', async () => {
    for (const r of [repo({ aberto: false }), repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } }), repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false } }), repo({ ctx: null })]) {
      expect((await criarConvite(r, 'g', { nome: 'Ana' }, AGORA)).ok).toBe(false)
      expect(r.criar).not.toHaveBeenCalled()
    }
  })
  it('recusa nome vazio e excesso de convites ativos', async () => {
    expect((await criarConvite(repo(), 'g', { nome: ' ' }, AGORA)).ok).toBe(false)
    expect((await criarConvite(repo({ ativos: 10 }), 'g', { nome: 'Ana' }, AGORA)).ok).toBe(false)
  })
})

describe('cancelar e listar', () => {
  it('cancela um convite da casa', async () => {
    const r = repo()
    expect((await cancelarConvite(r, 'g', ID)).ok).toBe(true)
    expect(r.revogar).toHaveBeenCalledWith('c', 'g', ID)
  })
  it('recusa sem permissão, id torto e convite já usado', async () => {
    expect((await cancelarConvite(repo({ aberto: false }), 'g', ID)).ok).toBe(false)
    expect((await cancelarConvite(repo(), 'g', 'x')).ok).toBe(false)
    const r = repo()
    r.revogar = vi.fn(async () => false)
    expect((await cancelarConvite(r, 'g', ID)).ok).toBe(false)
  })
  it('lista só os ativos, e nada com a chave fechada ou sem permissão', async () => {
    const r = repo()
    r.listar = async () => [
      { id: '1', nome: 'A', expiraEm: '2026-12-06T12:00:00Z', usadoEm: null, revogadoEm: null, criadoEm: '' },
      { id: '2', nome: 'B', expiraEm: '2026-12-06T12:00:00Z', usadoEm: '2026-12-04T10:00:00Z', revogadoEm: null, criadoEm: '' },
      { id: '3', nome: 'C', expiraEm: '2026-12-01T12:00:00Z', usadoEm: null, revogadoEm: null, criadoEm: '' },
    ]
    expect((await lerConvitesAtivos(r, AGORA))?.map((c) => c.id)).toEqual(['1'])
    expect(await lerConvitesAtivos(repo({ aberto: false }), AGORA)).toBeNull()
    expect(await lerConvitesAtivos(repo({ ctx: null }), AGORA)).toBeNull()
  })
})

describe('consultarConvite', () => {
  it('mostra para quem é o convite válido', async () => expect(await consultarConvite(repo(), CODIGO, AGORA)).toEqual({ nome: 'Ana' }))
  it('esconde se a chave está fechada, o código é torto, venceu ou foi usado', async () => {
    expect(await consultarConvite(repo({ aberto: false }), CODIGO, AGORA)).toBeNull()
    expect(await consultarConvite(repo(), 'curto', AGORA)).toBeNull()
    expect(await consultarConvite(repo(), CODIGO, new Date('2026-12-07T00:00:00Z'))).toBeNull()
    const r = repo()
    r.consultar = async () => ({ id: ID, casaId: 'c', nome: 'Ana', expiraEm: '2026-12-06T12:00:00Z', usadoEm: '2026-12-04T10:00:00Z', revogadoEm: null })
    expect(await consultarConvite(r, CODIGO, AGORA)).toBeNull()
  })
})

describe('aceitarConvite: aceite dos textos', () => {
  it('sem marcar o aceite, não reserva o convite nem cria a conta', async () => {
    for (const aceiteValor of [false, undefined, 'true', 1]) {
      const r = repo()
      const x = await aceitarConvite(r, { ...aceite, aceite: aceiteValor }, AGORA)
      expect(x).toEqual({ ok: false, erro: expect.stringContaining('Termos de Uso') })
      expect(r.reservar).not.toHaveBeenCalled()
      expect(r.criarUsuario).not.toHaveBeenCalled()
    }
  })
  it('registra o aceite antes de concluir a entrada na família', async () => {
    const ordem: string[] = []
    const r = repo()
    ;(r.registrarAceite as ReturnType<typeof vi.fn>).mockImplementation(async () => { ordem.push('aceite') })
    ;(r.concluir as ReturnType<typeof vi.fn>).mockImplementation(async () => { ordem.push('concluir') })
    expect((await aceitarConvite(r, aceite, AGORA)).ok).toBe(true)
    expect(r.registrarAceite).toHaveBeenCalledWith('novo')
    expect(ordem).toEqual(['aceite', 'concluir'])
  })
  it('se o registro do aceite falhar, desfaz: apaga o login e devolve o convite', async () => {
    const r = repo({ aceiteFalha: true })
    expect((await aceitarConvite(r, aceite, AGORA)).ok).toBe(false)
    expect(r.apagarUsuario).toHaveBeenCalledWith('novo')
    expect(r.liberar).toHaveBeenCalled()
    expect(r.concluir).not.toHaveBeenCalled()
  })
})

describe('aceitarConvite', () => {
  it('reserva, cria o login e conclui a entrada', async () => {
    const r = repo()
    expect(await aceitarConvite(r, aceite, AGORA)).toEqual({ ok: true, email: 'ana@exemplo.com' })
    expect(r.reservar).toHaveBeenCalledWith(hashDoCodigo(CODIGO), AGORA)
    expect(r.criarUsuario).toHaveBeenCalledWith('ana@exemplo.com', 'senha-bem-longa')
    expect(r.concluir).toHaveBeenCalledWith(ID, 'novo', 'Ana')
  })
  it('chave fechada ou código torto: nada acontece', async () => {
    const r = repo({ aberto: false })
    expect((await aceitarConvite(r, aceite, AGORA)).ok).toBe(false)
    expect((await aceitarConvite(repo(), { ...aceite, codigo: 'x' }, AGORA)).ok).toBe(false)
    expect(r.reservar).not.toHaveBeenCalled()
  })
  it('dados inválidos não gastam o convite', async () => {
    const r = repo()
    expect((await aceitarConvite(r, { ...aceite, senha: 'curta', confirmacao: 'curta' }, AGORA)).ok).toBe(false)
    expect(r.reservar).not.toHaveBeenCalled()
  })
  it('convite já usado, cancelado ou vencido: recusa', async () => {
    const r = repo({ reserva: false })
    expect(await aceitarConvite(r, aceite, AGORA)).toEqual({ ok: false, erro: expect.stringContaining('não vale mais') })
    expect(r.criarUsuario).not.toHaveBeenCalled()
  })
  it('e-mail em uso devolve o convite para tentar de novo', async () => {
    const r = repo({ usuario: { erro: 'email_em_uso' } })
    const x = await aceitarConvite(r, aceite, AGORA)
    expect(x.ok).toBe(false)
    expect(r.liberar).toHaveBeenCalledWith(ID)
    expect(r.concluir).not.toHaveBeenCalled()
  })
  it('falha ao concluir apaga o login criado e devolve o convite', async () => {
    const r = repo({ concluirFalha: true })
    expect((await aceitarConvite(r, aceite, AGORA)).ok).toBe(false)
    expect(r.apagarUsuario).toHaveBeenCalledWith('novo')
    expect(r.liberar).toHaveBeenCalledWith(ID)
  })
})
