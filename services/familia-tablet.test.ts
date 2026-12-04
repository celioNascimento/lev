import { describe, expect, it, vi } from 'vitest'
import type { MembroGestao } from '@/lib/familia/gestao'
import { hashDoCodigoDoTablet } from '@/lib/familia/codigo'
import type { ContextoGestao } from './familia-gestao'
import { criarCodigoDoTablet, desligarTablet, lerTablets, parearTablet, type TabletRepo } from './familia-tablet'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const GESTOR: ContextoGestao = { casaId: 'c', papel: 'adulto', podeGerir: true }
const ana: MembroGestao = { userId: U(1), nome: 'Ana', papel: 'adulto', podeGerir: true }
const sala: MembroGestao = { userId: U(7), nome: 'Sala', papel: 'quadro', podeGerir: false }
const agora = new Date('2026-12-04T12:00:00Z')

function repo(o: { aberto?: boolean; ctx?: ContextoGestao | null; membros?: MembroGestao[]; ativos?: number; reserva?: { id: string; casaId: string; nome: string } | null; login?: Awaited<ReturnType<TabletRepo['criarLogin']>>; concluirErro?: string; desligarErro?: string } = {}): TabletRepo {
  return {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.ctx === undefined ? GESTOR : o.ctx),
    membros: async () => o.membros ?? [ana, sala],
    contarCodigosAtivos: vi.fn(async () => o.ativos ?? 0),
    criarCodigo: vi.fn(async () => {}),
    reservar: vi.fn(async () => (o.reserva === undefined ? { id: 'cod', casaId: 'c', nome: 'Cozinha' } : o.reserva)),
    liberar: vi.fn(async () => {}),
    criarLogin: vi.fn(async () => o.login ?? { userId: 'novo' }),
    apagarLogin: vi.fn(async () => {}),
    concluir: vi.fn(async () => {
      if (o.concluirErro) throw new Error(o.concluirErro)
    }),
    desligar: vi.fn(async () => {
      if (o.desligarErro) throw new Error(o.desligarErro)
    }),
  }
}

describe('criarCodigoDoTablet', () => {
  it('gera o código formatado, guarda só o hash e vale 10 minutos', async () => {
    const r = repo()
    const x = await criarCodigoDoTablet(r, 'a', { nome: ' Cozinha ' }, agora, () => 'ABCDEFGH')
    expect(x).toEqual({ ok: true, codigo: 'ABCD-EFGH', nome: 'Cozinha', expiraEm: '2026-12-04T12:10:00.000Z' })
    expect(r.criarCodigo).toHaveBeenCalledWith('c', 'a', hashDoCodigoDoTablet('ABCDEFGH'), 'Cozinha', new Date('2026-12-04T12:10:00.000Z'))
  })
  it('chave fechada ou sem permissão: não cria nada', async () => {
    for (const r of [repo({ aberto: false }), repo({ ctx: null }), repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } }), repo({ ctx: { casaId: 'c', papel: 'quadro', podeGerir: false } }), repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false } })]) {
      expect((await criarCodigoDoTablet(r, 'a', { nome: 'Sala' }, agora)).ok).toBe(false)
      expect(r.criarCodigo).not.toHaveBeenCalled()
    }
  })
  it('o nome é obrigatório', async () => {
    const r = repo()
    expect((await criarCodigoDoTablet(r, 'a', { nome: '  ' }, agora)).ok).toBe(false)
    expect(r.criarCodigo).not.toHaveBeenCalled()
  })
  it('respeita o limite de 3 contando tablets pareados e códigos esperando', async () => {
    const tres = [ana, sala, { ...sala, userId: U(8) }, { ...sala, userId: U(9) }]
    for (const r of [repo({ membros: tres }), repo({ ativos: 2 })]) {
      expect((await criarCodigoDoTablet(r, 'a', { nome: 'Novo' }, agora)).ok).toBe(false)
      expect(r.criarCodigo).not.toHaveBeenCalled()
    }
    expect((await criarCodigoDoTablet(repo({ ativos: 1 }), 'a', { nome: 'Novo' }, agora)).ok).toBe(true)
  })
})

describe('lerTablets', () => {
  it('devolve só os tablets, e só para quem pode gerir', async () => {
    expect(await lerTablets(repo())).toEqual([sala])
    expect(await lerTablets(repo({ aberto: false }))).toBeNull()
    expect(await lerTablets(repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } }))).toBeNull()
  })
})

describe('desligarTablet', () => {
  it('desliga um tablet da família', async () => {
    const r = repo()
    expect(await desligarTablet(r, U(1), sala.userId)).toEqual({ ok: true })
    expect(r.desligar).toHaveBeenCalledWith('c', U(1), sala.userId)
  })
  it('recusa quem não é tablet, quem não é da família e id inválido', async () => {
    const r = repo()
    expect((await desligarTablet(r, U(1), ana.userId)).ok).toBe(false)
    expect((await desligarTablet(r, U(1), U(99))).ok).toBe(false)
    expect((await desligarTablet(r, U(1), 'x')).ok).toBe(false)
    expect(r.desligar).not.toHaveBeenCalled()
  })
  it('sem permissão ou chave fechada: não desliga', async () => {
    for (const r of [repo({ aberto: false }), repo({ ctx: null }), repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } })]) {
      expect((await desligarTablet(r, U(1), sala.userId)).ok).toBe(false)
      expect(r.desligar).not.toHaveBeenCalled()
    }
  })
  it('o banco disse que já não era da família: avisa sem quebrar', async () => {
    const r = repo({ desligarErro: 'Falha ao desligar o tablet: Esse tablet não faz parte da família' })
    expect((await desligarTablet(r, U(1), sala.userId)).ok).toBe(false)
  })
})

describe('parearTablet', () => {
  const sufixo = () => 'K3X9M2QP'
  const senha = () => 'SENHA-ALEATORIA'
  it('reserva, cria o login com a marca de tablet e conclui', async () => {
    const r = repo()
    const x = await parearTablet(r, { codigo: 'abcd-efgh' }, agora, sufixo, senha)
    expect(x).toEqual({ ok: true, email: 'tablet.k3x9m2qp@familia.lev.invalid', senha: 'SENHA-ALEATORIA' })
    expect(r.reservar).toHaveBeenCalledWith(hashDoCodigoDoTablet('ABCDEFGH'), agora)
    expect(r.criarLogin).toHaveBeenCalledWith('tablet.k3x9m2qp@familia.lev.invalid', 'SENHA-ALEATORIA')
    expect(r.concluir).toHaveBeenCalledWith('cod', 'novo')
  })
  it('chave fechada, formato errado ou código que não vale: não cria nada', async () => {
    for (const [r, codigo] of [
      [repo({ aberto: false }), 'ABCD-EFGH'],
      [repo(), 'curto'],
      [repo({ reserva: null }), 'ABCD-EFGH'],
    ] as const) {
      expect((await parearTablet(r, { codigo }, agora, sufixo, senha)).ok).toBe(false)
      expect(r.criarLogin).not.toHaveBeenCalled()
    }
  })
  it('falha ao criar o login: devolve o código sem concluir', async () => {
    const r = repo({ login: { erro: 'falha' } })
    expect((await parearTablet(r, { codigo: 'ABCD-EFGH' }, agora, sufixo, senha)).ok).toBe(false)
    expect(r.liberar).toHaveBeenCalledWith('cod')
    expect(r.concluir).not.toHaveBeenCalled()
  })
  it('falha ao concluir: apaga o login criado e devolve o código', async () => {
    const r = repo({ concluirErro: 'x' })
    expect((await parearTablet(r, { codigo: 'ABCD-EFGH' }, agora, sufixo, senha)).ok).toBe(false)
    expect(r.apagarLogin).toHaveBeenCalledWith('novo')
    expect(r.liberar).toHaveBeenCalledWith('cod')
  })
  it('limite de tablets estourado na hora de concluir: mensagem própria', async () => {
    const r = repo({ concluirErro: 'Falha ao concluir o pareamento: Tablets demais nesta família' })
    const x = await parearTablet(r, { codigo: 'ABCD-EFGH' }, agora, sufixo, senha)
    expect(x.ok).toBe(false)
    expect(!x.ok && x.erro).toContain('máximo')
    expect(r.apagarLogin).toHaveBeenCalledWith('novo')
  })
})
