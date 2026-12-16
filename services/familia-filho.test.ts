import { describe, expect, it, vi } from 'vitest'
import type { MembroGestao } from '@/lib/familia/gestao'
import type { ContextoGestao } from './familia-gestao'
import { cadastrarFilho, cadastrarFilhoDormente, darAcessoAoFilho, escolherPrimeiraSenha, redefinirAcessoDoFilho, type FilhoRepo, type PrimeiraSenhaRepo } from './familia-filho'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const GESTOR: ContextoGestao = { casaId: 'c', papel: 'adulto', podeGerir: true }
const leo: MembroGestao = { userId: U(3), nome: 'Léo', papel: 'filho', podeGerir: false }
const ana: MembroGestao = { userId: U(1), nome: 'Ana', papel: 'adulto', podeGerir: true }

function repo(o: { aberto?: boolean; ctx?: ContextoGestao | null; membros?: MembroGestao[]; login?: Awaited<ReturnType<FilhoRepo['criarLogin']>>; concluirFalha?: boolean; aceiteFalha?: boolean; liberarFalha?: boolean; acessoFalha?: boolean } = {}): FilhoRepo {
  return {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.ctx === undefined ? GESTOR : o.ctx),
    membros: async () => o.membros ?? [ana, leo],
    criarLogin: vi.fn(async () => o.login ?? { userId: 'novo' }),
    apagarLogin: vi.fn(async () => {}),
    concluir: vi.fn(async () => { if (o.concluirFalha) throw new Error('x') }),
    registrarAceiteDoResponsavel: vi.fn(async () => { if (o.aceiteFalha) throw new Error('x') }),
    redefinirAcesso: vi.fn(async () => 'leo.k3x9@familia.lev.invalid'),
    registrar: vi.fn(async () => {}),
    criarLoginDormente: vi.fn(async () => o.login ?? { userId: 'novo' }),
    concluirDormente: vi.fn(async () => { if (o.concluirFalha) throw new Error('x') }),
    liberarLogin: vi.fn(async () => { if (o.liberarFalha) throw new Error('x'); return 'miguel.k3x9@familia.lev.invalid' }),
    bloquearLogin: vi.fn(async () => {}),
    concluirAcesso: vi.fn(async () => { if (o.acessoFalha) throw new Error('x') }),
  }
}
const gerar = [() => 'SENHA-PROVISORIA', () => 'k3x9'] as const

describe('cadastrarFilho', () => {
  it('cria o login interno com a senha provisória e conclui', async () => {
    const r = repo()
    const x = await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)
    expect(x).toEqual({ ok: true, nome: 'Léo', login: 'leo.k3x9@familia.lev.invalid', senha: 'SENHA-PROVISORIA' })
    expect(r.criarLogin).toHaveBeenCalledWith('leo.k3x9@familia.lev.invalid', 'SENHA-PROVISORIA')
    expect(r.concluir).toHaveBeenCalledWith('c', 'a', 'novo', 'Léo')
  })
  it('chave fechada ou sem permissão: não cria nada', async () => {
    for (const r of [repo({ aberto: false }), repo({ ctx: null }), repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } }), repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false } })]) {
      expect((await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)).ok).toBe(false)
      expect(r.criarLogin).not.toHaveBeenCalled()
    }
  })
  it('recusa nome vazio e excesso de filhos', async () => {
    expect((await cadastrarFilho(repo(), 'a', { nome: ' ', aceiteResponsavel: true }, ...gerar)).ok).toBe(false)
    const muitos = Array.from({ length: 8 }, (_, i): MembroGestao => ({ userId: U(10 + i), nome: 'F', papel: 'filho', podeGerir: false }))
    expect((await cadastrarFilho(repo({ membros: muitos }), 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)).ok).toBe(false)
  })
  it('login repetido ou falha ao criar: avisa sem concluir', async () => {
    const r = repo({ login: { erro: 'login_em_uso' } })
    expect((await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)).ok).toBe(false)
    expect(r.concluir).not.toHaveBeenCalled()
  })
  it('falha ao concluir apaga o login criado', async () => {
    const r = repo({ concluirFalha: true })
    expect((await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)).ok).toBe(false)
    expect(r.apagarLogin).toHaveBeenCalledWith('novo')
  })
})

describe('cadastrarFilho: aceite do responsável', () => {
  it('sem a confirmação do responsável, não cria nada', async () => {
    for (const valor of [false, undefined, 'true']) {
      const r = repo()
      const x = await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: valor }, ...gerar)
      expect(x).toEqual({ ok: false, erro: expect.stringContaining('responsável') })
      expect(r.criarLogin).not.toHaveBeenCalled()
    }
  })
  it('registra quem aceitou pelo filho', async () => {
    const r = repo()
    expect((await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)).ok).toBe(true)
    expect(r.registrarAceiteDoResponsavel).toHaveBeenCalledWith('novo', 'a')
  })
  it('se o registro do aceite falhar, apaga o login criado e não entrega a senha', async () => {
    const r = repo({ aceiteFalha: true })
    expect((await cadastrarFilho(r, 'a', { nome: 'Léo', aceiteResponsavel: true }, ...gerar)).ok).toBe(false)
    expect(r.apagarLogin).toHaveBeenCalledWith('novo')
  })
})

describe('redefinirAcessoDoFilho', () => {
  it('troca a senha, zera o 2º fator e registra', async () => {
    const r = repo()
    const x = await redefinirAcessoDoFilho(r, 'a', leo.userId, () => 'NOVA-SENHA-XXXX')
    expect(x).toEqual({ ok: true, nome: 'Léo', login: 'leo.k3x9@familia.lev.invalid', senha: 'NOVA-SENHA-XXXX' })
    expect(r.redefinirAcesso).toHaveBeenCalledWith(leo.userId, 'NOVA-SENHA-XXXX')
    expect(r.registrar).toHaveBeenCalledWith('c', 'a', leo.userId, 'Léo', 'redefiniu_acesso')
  })
  it('só filho da família, e só com permissão', async () => {
    const r = repo()
    expect((await redefinirAcessoDoFilho(r, 'a', ana.userId)).ok).toBe(false)
    expect((await redefinirAcessoDoFilho(r, 'a', U(99))).ok).toBe(false)
    expect((await redefinirAcessoDoFilho(r, 'a', 'x')).ok).toBe(false)
    const fechado = repo({ aberto: false })
    expect((await redefinirAcessoDoFilho(fechado, 'a', leo.userId)).ok).toBe(false)
    expect(fechado.redefinirAcesso).not.toHaveBeenCalled()
  })
})

describe('escolherPrimeiraSenha', () => {
  function primeira(o: { precisa?: boolean; igual?: boolean } = {}): PrimeiraSenhaRepo {
    return { precisaTrocar: async () => o.precisa ?? true, igualAAtual: async () => o.igual ?? false, definir: vi.fn(async () => {}) }
  }
  const ok = { nova: 'senha-bem-longa', confirmacao: 'senha-bem-longa' }
  it('grava a senha escolhida', async () => {
    const r = primeira()
    expect((await escolherPrimeiraSenha(r, 'u', ok)).ok).toBe(true)
    expect(r.definir).toHaveBeenCalledWith('u', 'senha-bem-longa')
  })
  it('recusa senha curta, diferente da confirmação, igual à provisória ou sem aviso na conta', async () => {
    const r = primeira()
    expect((await escolherPrimeiraSenha(r, 'u', { nova: 'curta', confirmacao: 'curta' })).ok).toBe(false)
    expect((await escolherPrimeiraSenha(r, 'u', { nova: 'senha-bem-longa', confirmacao: 'outra-senha-longa' })).ok).toBe(false)
    const igual = primeira({ igual: true })
    expect((await escolherPrimeiraSenha(igual, 'u', ok)).ok).toBe(false)
    const sem = primeira({ precisa: false })
    expect((await escolherPrimeiraSenha(sem, 'u', ok)).ok).toBe(false)
    for (const x of [r, igual, sem]) expect(x.definir).not.toHaveBeenCalled()
  })
})

const miguel: MembroGestao = { userId: U(5), nome: 'Miguel', papel: 'filho', podeGerir: false, dormente: true }

describe('cadastrarFilhoDormente', () => {
  it('cria o login BLOQUEADO com senha aleatória que não volta para a tela', async () => {
    const r = repo()
    const x = await cadastrarFilhoDormente(r, 'a', { nome: 'Miguel', aceiteResponsavel: true }, () => 'SENHA-QUE-NINGUEM-VE', () => 'k3x9')
    expect(x).toEqual({ ok: true, userId: 'novo', nome: 'Miguel' })
    expect(JSON.stringify(x)).not.toContain('SENHA')
    expect(r.criarLoginDormente).toHaveBeenCalledWith('miguel.k3x9@familia.lev.invalid', 'SENHA-QUE-NINGUEM-VE')
    expect(r.criarLogin).not.toHaveBeenCalled()
    expect(r.concluirDormente).toHaveBeenCalledWith('c', 'a', 'novo', 'Miguel')
    expect(r.registrarAceiteDoResponsavel).toHaveBeenCalledWith('novo', 'a')
  })
  it('chave fechada, sem permissão, sem aceite, nome vazio ou filhos demais: não cria nada', async () => {
    const muitos = Array.from({ length: 8 }, (_, i): MembroGestao => ({ userId: U(20 + i), nome: 'F', papel: 'filho', podeGerir: false, dormente: true }))
    const casos: [FilhoRepo, unknown, unknown][] = [
      [repo({ aberto: false }), 'Miguel', true],
      [repo({ ctx: null }), 'Miguel', true],
      [repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } }), 'Miguel', true],
      [repo(), 'Miguel', false],
      [repo(), ' ', true],
      [repo({ membros: muitos }), 'Miguel', true],
    ]
    for (const [r, nome, aceite] of casos) {
      expect((await cadastrarFilhoDormente(r, 'a', { nome, aceiteResponsavel: aceite })).ok).toBe(false)
      expect(r.criarLoginDormente).not.toHaveBeenCalled()
    }
  })
  it('falha ao concluir apaga o login criado', async () => {
    const r = repo({ concluirFalha: true })
    expect((await cadastrarFilhoDormente(r, 'a', { nome: 'Miguel', aceiteResponsavel: true })).ok).toBe(false)
    expect(r.apagarLogin).toHaveBeenCalledWith('novo')
  })
  it('login repetido avisa sem concluir', async () => {
    const r = repo({ login: { erro: 'login_em_uso' } })
    expect((await cadastrarFilhoDormente(r, 'a', { nome: 'Miguel', aceiteResponsavel: true })).ok).toBe(false)
    expect(r.concluirDormente).not.toHaveBeenCalled()
  })
})

describe('darAcessoAoFilho', () => {
  it('libera o login com senha provisória e conclui', async () => {
    const r = repo({ membros: [ana, miguel] })
    const x = await darAcessoAoFilho(r, 'a', miguel.userId, () => 'PROVISORIA')
    expect(x).toEqual({ ok: true, nome: 'Miguel', login: 'miguel.k3x9@familia.lev.invalid', senha: 'PROVISORIA' })
    expect(r.liberarLogin).toHaveBeenCalledWith(miguel.userId, 'PROVISORIA')
    expect(r.concluirAcesso).toHaveBeenCalledWith('c', 'a', miguel.userId)
  })
  it('só gestor; só filho dormente; id inválido', async () => {
    for (const [r, alvo] of [
      [repo({ membros: [ana, miguel], ctx: { casaId: 'c', papel: 'adulto', podeGerir: false } }), miguel.userId],
      [repo({ membros: [ana, miguel], aberto: false }), miguel.userId],
      [repo({ membros: [ana, leo] }), leo.userId], // já tem acesso
      [repo({ membros: [ana, miguel] }), ana.userId], // adulto
      [repo({ membros: [ana, miguel] }), 'xx'],
      [repo({ membros: [ana, miguel] }), U(99)], // fora da família
    ] as [FilhoRepo, string][]) {
      expect((await darAcessoAoFilho(r, 'a', alvo)).ok).toBe(false)
      expect(r.liberarLogin).not.toHaveBeenCalled()
    }
  })
  it('se não concluir, volta a bloquear o login e não devolve senha', async () => {
    for (const o of [{ acessoFalha: true }, { liberarFalha: true }]) {
      const r = repo({ membros: [ana, miguel], ...o })
      const x = await darAcessoAoFilho(r, 'a', miguel.userId, () => 'PROVISORIA')
      expect(x.ok).toBe(false)
      expect(JSON.stringify(x)).not.toContain('PROVISORIA')
      expect(r.bloquearLogin).toHaveBeenCalledWith(miguel.userId)
    }
  })
})

describe('redefinirAcessoDoFilho com dormente', () => {
  it('recusa: dormente usa "Dar acesso"', async () => {
    const r = repo({ membros: [ana, miguel] })
    expect((await redefinirAcessoDoFilho(r, 'a', miguel.userId)).ok).toBe(false)
    expect(r.redefinirAcesso).not.toHaveBeenCalled()
  })
})
