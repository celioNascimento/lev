// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { lerChavesDaFicha, type Cifrado } from '@/lib/familia/ficha-cripto'
import type { MembroGestao } from '@/lib/familia/gestao'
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
function repo(o: { aberto?: boolean; ctx?: ContextoGestao | null; membros?: MembroGestao[] } = {}) {
  const banco = { aberta: new Map<string, AbertaGravada>(), sensivel: new Map<string, Cifrado>() }
  const r: FichaRepo = {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.ctx === undefined ? ADULTO : o.ctx),
    membros: async () => o.membros ?? [ana, caio, miguel, davi],
    lerAberta: async (id) => banco.aberta.get(id) ?? null,
    gravarAberta: vi.fn(async (_c, id, a, saude) => { banco.aberta.set(id, { ...a, saudeLiberada: saude }) }),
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
