// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { lerChavesDaFicha, type Cifrado } from '@/lib/familia/ficha-cripto'
import type { MembroGestao } from '@/lib/familia/gestao'
import type { Compromisso } from '@/lib/quadro/agenda'
import { lerFicha, salvarFicha, type AbertaGravada, type FichaRepo } from './familia-ficha'
import type { ContextoGestao } from './familia-gestao'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ana: MembroGestao = { userId: U(1), nome: 'Ana', papel: 'adulto', podeGerir: true }
const caio: MembroGestao = { userId: U(2), nome: 'Caio', papel: 'adulto', podeGerir: false }
const miguel: MembroGestao = { userId: U(5), nome: 'Miguel', papel: 'filho', podeGerir: false, dormente: true }
const davi: MembroGestao = { userId: U(6), nome: 'Davi', papel: 'filho', podeGerir: false }
const chaves = () => lerChavesDaFicha({ FICHA_FILHO_CHAVES: `1:${randomBytes(32).toString('base64')}` })
const ADULTO: ContextoGestao = { casaId: 'c', papel: 'adulto', podeGerir: false }

// Repositório em memória: guarda o que o serviço grava, inclusive o texto cifrado.
function repo(o: { aberto?: boolean; ctx?: ContextoGestao | null; membros?: MembroGestao[]; compromissos?: Compromisso[] } = {}) {
  const banco = { aberta: new Map<string, AbertaGravada>(), sensivel: new Map<string, Cifrado>() }
  const r: FichaRepo = {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.ctx === undefined ? ADULTO : o.ctx),
    membros: async () => o.membros ?? [ana, caio, miguel, davi],
    lerAberta: async (id) => banco.aberta.get(id) ?? null,
    gravarAberta: vi.fn(async (_c, id, a, lib) => { banco.aberta.set(id, { ...a, ...lib }) }),
    compromissosDoFilho: vi.fn(async () => o.compromissos ?? []),
    lerSensivel: async (id) => banco.sensivel.get(id) ?? null,
    gravarSensivel: vi.fn(async (_c, id, c) => { banco.sensivel.set(id, c) }),
  }
  return { r, banco }
}
const FICHA = {
  aberta: { apelido: 'Mig', nascimento: '2019-05-10', escola: 'Escola X', turno: 'tarde' },
  sensivel: { localNascimento: 'Londrina', tipoSanguineo: 'O+', alergias: 'amendoim-falso', memorias: 'primeiro passo' },
}
const HOJE = new Date(Date.UTC(2026, 11, 16))

describe('salvarFicha', () => {
  it('qualquer adulto da família grava; a parte sensível vai cifrada', async () => {
    const { r, banco } = repo()
    const k = chaves()
    expect(await salvarFicha(r, () => k, caio.userId, miguel.userId, FICHA, HOJE)).toEqual({ ok: true })
    expect(banco.aberta.get(miguel.userId)).toMatchObject({ apelido: 'Mig', escola: 'Escola X', saudeLiberada: false })
    const guardado = JSON.stringify([...banco.sensivel.values()])
    expect(guardado).not.toContain('amendoim')
    expect(guardado).not.toContain('Londrina')
  })
  it('lê de volta o que gravou', async () => {
    const { r } = repo()
    const k = chaves()
    await salvarFicha(r, () => k, ana.userId, miguel.userId, FICHA, HOJE)
    const x = await lerFicha(r, () => k, ana.userId, miguel.userId)
    expect(x).toMatchObject({ ok: true, ficha: { podeEditar: true, aberta: { apelido: 'Mig' }, sensivel: { alergias: 'amendoim-falso', tipoSanguineo: 'O+' } } })
  })
  it('saudeLiberada só muda quando mandada; sem ela, mantém', async () => {
    const { r, banco } = repo()
    const k = chaves()
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, saudeLiberada: true }, HOJE)
    await salvarFicha(r, () => k, ana.userId, miguel.userId, FICHA, HOJE)
    expect(banco.aberta.get(miguel.userId)?.saudeLiberada).toBe(true)
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, saudeLiberada: false }, HOJE)
    expect(banco.aberta.get(miguel.userId)?.saudeLiberada).toBe(false)
  })
  it('recusa: chave fechada, sem família, filho como autor, id ruim, adulto/outro como alvo, ficha inválida', async () => {
    const k = chaves()
    const casos: [ReturnType<typeof repo>, unknown, unknown][] = [
      [repo({ aberto: false }), miguel.userId, FICHA],
      [repo({ ctx: null }), miguel.userId, FICHA],
      [repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false } }), davi.userId, FICHA],
      [repo({ ctx: { casaId: 'c', papel: 'quadro', podeGerir: false } }), miguel.userId, FICHA],
      [repo(), 'xx', FICHA],
      [repo(), ana.userId, FICHA],
      [repo(), U(99), FICHA],
      [repo(), miguel.userId, { aberta: { nascimento: '2027-01-01' } }],
    ]
    for (const [{ r, banco }, alvo, ficha] of casos) {
      expect((await salvarFicha(r, () => k, ana.userId, alvo, ficha, HOJE)).ok).toBe(false)
      expect(banco.aberta.size + banco.sensivel.size).toBe(0)
    }
  })
  it('sem a chave configurada: erro claro, nada gravado, e a chave nunca aparece', async () => {
    const { r, banco } = repo()
    const x = await salvarFicha(r, () => lerChavesDaFicha({}), ana.userId, miguel.userId, FICHA, HOJE)
    expect(x).toMatchObject({ ok: false, erro: expect.stringContaining('proteção') })
    expect(banco.aberta.size + banco.sensivel.size).toBe(0)
  })
})

const comp = (o: Partial<Compromisso>): Compromisso => ({ id: 'c1', titulo: 'Dentista', dia: '2026-12-20', horaInicio: '15:00', horaFim: null, local: 'Clínica', repete: 'nao', repeteAte: null, soAdultos: true, paraTodos: false, criadoPor: ana.userId, filhos: [miguel.userId], ...o })

describe('liberação dos compromissos', () => {
  it('começa desligada, só muda quando mandada e não mexe na liberação da saúde', async () => {
    const { r, banco } = repo()
    const k = chaves()
    await salvarFicha(r, () => k, ana.userId, miguel.userId, FICHA, HOJE)
    expect(banco.aberta.get(miguel.userId)).toMatchObject({ saudeLiberada: false, compromissosLiberados: false })
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, compromissosLiberados: true }, HOJE)
    expect(banco.aberta.get(miguel.userId)).toMatchObject({ saudeLiberada: false, compromissosLiberados: true })
    await salvarFicha(r, () => k, ana.userId, miguel.userId, FICHA, HOJE)
    expect(banco.aberta.get(miguel.userId)?.compromissosLiberados).toBe(true)
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, saudeLiberada: true }, HOJE)
    expect(banco.aberta.get(miguel.userId)).toMatchObject({ saudeLiberada: true, compromissosLiberados: true })
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, compromissosLiberados: false }, HOJE)
    expect(banco.aberta.get(miguel.userId)).toMatchObject({ saudeLiberada: true, compromissosLiberados: false })
  })
  it('valor que não é verdadeiro/falso é ignorado (mantém o que estava)', async () => {
    const { r, banco } = repo()
    const k = chaves()
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, compromissosLiberados: true }, HOJE)
    await salvarFicha(r, () => k, ana.userId, miguel.userId, { ...FICHA, compromissosLiberados: 'não' }, HOJE)
    expect(banco.aberta.get(miguel.userId)?.compromissosLiberados).toBe(true)
  })
  it('filho e tablet não mudam a liberação (nem chegam a gravar)', async () => {
    for (const papel of ['filho', 'quadro'] as const) {
      const { r, banco } = repo({ ctx: { casaId: 'c', papel, podeGerir: false } })
      const x = await salvarFicha(r, chaves, davi.userId, davi.userId, { ...FICHA, compromissosLiberados: true }, HOJE)
      expect(x.ok).toBe(false)
      expect(banco.aberta.size).toBe(0)
    }
  })
})

describe('compromissos na ficha', () => {
  const DIA = '2026-12-16'
  it('o adulto recebe os próximos, do mais perto ao mais longe, sem os que já passaram nem os além de 90 dias', async () => {
    const { r } = repo({ compromissos: [
      comp({ id: 'a', titulo: 'Passou', dia: '2026-12-10' }),
      comp({ id: 'b', titulo: 'Longe', dia: '2027-06-01' }),
      comp({ id: 'c', titulo: 'Depois', dia: '2026-12-30', horaInicio: null, local: null }),
      comp({ id: 'd', titulo: 'Logo', dia: '2026-12-18', horaInicio: '09:00' }),
    ] })
    const x = await lerFicha(r, chaves, ana.userId, miguel.userId, DIA)
    expect(x).toMatchObject({ ok: true })
    if (!x.ok) return
    expect(x.ficha.compromissos).toEqual([
      { id: 'd', titulo: 'Logo', dia: '2026-12-18', horaInicio: '09:00', local: 'Clínica' },
      { id: 'c', titulo: 'Depois', dia: '2026-12-30', horaInicio: null, local: null },
    ])
  })
  it('mostra no máximo 5 e conta cada dia de um compromisso que repete', async () => {
    const { r } = repo({ compromissos: [comp({ id: 'r', titulo: 'Natação', dia: '2026-12-17', repete: 'semanal' })] })
    const x = await lerFicha(r, chaves, ana.userId, miguel.userId, DIA)
    if (!x.ok) throw new Error('esperava ok')
    expect(x.ficha.compromissos).toHaveLength(5)
    expect(x.ficha.compromissos.map((c) => c.dia)).toEqual(['2026-12-17', '2026-12-24', '2026-12-31', '2027-01-07', '2027-01-14'])
  })
  it('sem compromissos: lista vazia', async () => {
    const x = await lerFicha(repo().r, chaves, ana.userId, miguel.userId, DIA)
    expect(x).toMatchObject({ ok: true, ficha: { compromissos: [], compromissosLiberados: false } })
  })
  it('o filho lê a própria ficha sem a lista (nem consulta os compromissos) e vê se está liberado', async () => {
    const k = chaves()
    const { r } = repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false }, compromissos: [comp({ filhos: [davi.userId] })] })
    await salvarFicha({ ...r, contexto: async () => ADULTO }, () => k, ana.userId, davi.userId, { ...FICHA, compromissosLiberados: true }, HOJE)
    const x = await lerFicha(r, () => k, davi.userId, davi.userId, DIA)
    expect(x).toMatchObject({ ok: true, ficha: { podeEditar: false, compromissosLiberados: true, compromissos: [] } })
    expect(r.compromissosDoFilho).not.toHaveBeenCalled()
  })
  it('só pede os compromissos do filho que passou na checagem, da casa do adulto', async () => {
    const { r } = repo()
    await lerFicha(r, chaves, ana.userId, miguel.userId, DIA)
    expect(r.compromissosDoFilho).toHaveBeenCalledWith('c', miguel.userId)
    ;(r.compromissosDoFilho as ReturnType<typeof vi.fn>).mockClear()
    expect((await lerFicha(r, chaves, ana.userId, U(99), DIA)).ok).toBe(false)
    expect(r.compromissosDoFilho).not.toHaveBeenCalled()
  })
})

describe('lerFicha', () => {
  it('ficha ainda não preenchida volta vazia', async () => {
    const { r } = repo()
    const x = await lerFicha(r, chaves, ana.userId, miguel.userId)
    expect(x).toMatchObject({ ok: true, ficha: { aberta: { apelido: null }, sensivel: { memorias: null }, saudeLiberada: false } })
  })
  it('o filho com acesso lê a própria, só leitura, e a saúde some até os pais liberarem', async () => {
    const k = chaves()
    const { r } = repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false } })
    await salvarFicha({ ...r, contexto: async () => ADULTO }, () => k, ana.userId, davi.userId, FICHA, HOJE)
    const antes = await lerFicha(r, () => k, davi.userId, davi.userId)
    expect(antes).toMatchObject({ ok: true, ficha: { podeEditar: false, sensivel: { localNascimento: 'Londrina', memorias: 'primeiro passo', alergias: null, tipoSanguineo: null } } })
    await salvarFicha({ ...r, contexto: async () => ADULTO }, () => k, ana.userId, davi.userId, { ...FICHA, saudeLiberada: true }, HOJE)
    const depois = await lerFicha(r, () => k, davi.userId, davi.userId)
    expect(depois).toMatchObject({ ok: true, ficha: { sensivel: { alergias: 'amendoim-falso', tipoSanguineo: 'O+' } } })
  })
  it('o filho não lê a ficha do irmão, e o dormente não lê nada', async () => {
    const k = chaves()
    const filho = repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false } })
    expect((await lerFicha(filho.r, () => k, davi.userId, miguel.userId)).ok).toBe(false)
    expect((await lerFicha(filho.r, () => k, miguel.userId, miguel.userId)).ok).toBe(false)
  })
  it('tablet não lê', async () => {
    const t = repo({ ctx: { casaId: 'c', papel: 'quadro', podeGerir: false } })
    expect((await lerFicha(t.r, chaves, ana.userId, miguel.userId)).ok).toBe(false)
  })
  it('bloco adulterado ou chave trocada: erro genérico, sem vazar nada', async () => {
    const { r, banco } = repo()
    await salvarFicha(r, chaves, ana.userId, miguel.userId, FICHA, HOJE)
    const x = await lerFicha(r, chaves, ana.userId, miguel.userId) // outra chave
    expect(x).toEqual({ ok: false, erro: 'Não foi possível abrir essa ficha agora.' })
    expect(JSON.stringify(x)).not.toContain('Londrina')
    expect(banco.sensivel.size).toBe(1)
  })
})
