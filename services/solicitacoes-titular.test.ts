import { describe, expect, it } from 'vitest'
import {
  ERRO_FILA_NEGADA,
  ERRO_RESPOSTA_JA_FINAL,
  ERRO_RESPOSTA_NAO_ACHEI,
  ERRO_SOLICITACAO_LIMITE,
  ERRO_SOLICITACAO_SO_ADULTO,
  ERRO_SOLICITACAO_TITULAR,
  MAX_ABERTAS_POR_PESSOA,
  VARIAVEL_DO_ENCARREGADO,
  type EstadoDaSolicitacao,
} from '@/lib/privacidade/solicitacoes'
import {
  abrirSolicitacao,
  lerFila,
  lerPaginaDoTitular,
  responderSolicitacao,
  type NovaSolicitacao,
  type RespostaGravada,
  type SolicitacaoNaFila,
  type SolicitacoesRepo,
} from './solicitacoes-titular'

const AGORA = new Date('2026-12-05T12:00:00Z')
const ENV = { [VARIAVEL_DO_ENCARREGADO]: 'celio' }
const pedido = { tipo: 'correcao', descricao: 'meu nome está errado' }

function repoFalso(sobre: Partial<SolicitacoesRepo> = {}) {
  const criadas: NovaSolicitacao[] = []
  const respostas: { id: string; dados: RespostaGravada }[] = []
  const repo: SolicitacoesRepo = {
    papel: async () => 'adulto',
    filhosDaFamilia: async () => [{ id: 'f1', nome: 'Caio' }],
    doSolicitante: async () => [],
    contarEmAberto: async () => 0,
    criar: async (d) => void criadas.push(d),
    todos: async () => [],
    estadoDe: async () => 'aberta',
    responder: async (id, dados) => {
      respostas.push({ id, dados })
      return true
    },
    ...sobre,
  }
  return { repo, criadas, respostas }
}

const naFila = (id: string, estado: EstadoDaSolicitacao, prazoEm: string): SolicitacaoNaFila => ({
  id,
  tipo: 'acesso',
  descricao: 'x',
  estado,
  criadaEm: '2026-12-01T00:00:00Z',
  prazoEm,
  respondidaEm: null,
  resposta: null,
  emNomeDe: null,
  solicitanteNome: 'Ana',
  solicitanteEmail: 'ana@t.t',
})

describe('lerPaginaDoTitular', () => {
  it('adulto vê os filhos e os pedidos dele', async () => {
    const { repo } = repoFalso()
    expect(await lerPaginaDoTitular(repo, 'u1')).toEqual({ tipo: 'pode', filhos: [{ id: 'f1', nome: 'Caio' }], pedidos: [] })
  })
  it('filho, tablet e quem não tem papel não abrem pedido', async () => {
    for (const papel of ['filho', 'quadro', null] as const) {
      const { repo } = repoFalso({ papel: async () => papel })
      expect(await lerPaginaDoTitular(repo, 'u1'), String(papel)).toEqual({ tipo: 'nao_pode' })
    }
  })
})

describe('abrirSolicitacao', () => {
  it('grava o pedido com prazo de 15 dias a partir de agora', async () => {
    const { repo, criadas } = repoFalso()
    expect(await abrirSolicitacao(repo, 'u1', pedido, AGORA)).toEqual({ ok: true })
    expect(criadas).toEqual([{ userId: 'u1', titularId: null, tipo: 'correcao', descricao: 'meu nome está errado', prazoEm: '2026-12-20T12:00:00.000Z' }])
  })
  it('em nome de um filho da família', async () => {
    const { repo, criadas } = repoFalso()
    expect(await abrirSolicitacao(repo, 'u1', { ...pedido, emNomeDe: 'f1' }, AGORA)).toEqual({ ok: true })
    expect(criadas[0].titularId).toBe('f1')
  })
  it('não aceita pedir em nome de quem não é filho da família', async () => {
    const { repo, criadas } = repoFalso()
    expect(await abrirSolicitacao(repo, 'u1', { ...pedido, emNomeDe: 'estranho' }, AGORA)).toEqual({ ok: false, erro: ERRO_SOLICITACAO_TITULAR })
    expect(criadas).toEqual([])
  })
  it('filho e tablet não abrem pedido', async () => {
    for (const papel of ['filho', 'quadro', null] as const) {
      const { repo, criadas } = repoFalso({ papel: async () => papel })
      expect(await abrirSolicitacao(repo, 'u1', pedido, AGORA), String(papel)).toEqual({ ok: false, erro: ERRO_SOLICITACAO_SO_ADULTO })
      expect(criadas).toEqual([])
    }
  })
  it('limita os pedidos em aberto por pessoa', async () => {
    const { repo, criadas } = repoFalso({ contarEmAberto: async () => MAX_ABERTAS_POR_PESSOA })
    expect(await abrirSolicitacao(repo, 'u1', pedido, AGORA)).toEqual({ ok: false, erro: ERRO_SOLICITACAO_LIMITE })
    expect(criadas).toEqual([])
  })
  it('texto inválido nem chega ao banco', async () => {
    let tocou = false
    const { repo } = repoFalso({ papel: async () => { tocou = true; return 'adulto' } })
    expect((await abrirSolicitacao(repo, 'u1', { tipo: 'acesso', descricao: ' ' }, AGORA)).ok).toBe(false)
    expect(tocou).toBe(false)
  })
})

describe('lerFila', () => {
  it('só o encarregado lê a fila; os outros recebem nulo e o banco nem é consultado', async () => {
    let leu = false
    const { repo } = repoFalso({ todos: async () => { leu = true; return [] } })
    expect(await lerFila(repo, 'outra', ENV)).toBeNull()
    expect(await lerFila(repo, 'celio', {})).toBeNull()
    expect(leu).toBe(false)
  })
  it('para o encarregado, vem ordenada: em aberto com prazo mais curto primeiro', async () => {
    const { repo } = repoFalso({ todos: async () => [naFila('a', 'atendida', '2026-12-01'), naFila('b', 'aberta', '2026-12-20'), naFila('c', 'aberta', '2026-12-10')] })
    expect((await lerFila(repo, 'celio', ENV))?.map((x) => x.id)).toEqual(['c', 'b', 'a'])
  })
})

describe('responderSolicitacao', () => {
  it('resposta final grava situação, texto, quem respondeu e a data', async () => {
    const { repo, respostas } = repoFalso()
    expect(await responderSolicitacao(repo, 'celio', { id: 'p1', estado: 'atendida', resposta: 'Corrigido.' }, AGORA, ENV)).toEqual({ ok: true })
    expect(respostas).toEqual([{ id: 'p1', dados: { estado: 'atendida', resposta: 'Corrigido.', respondidaPor: 'celio', respondidaEm: '2026-12-05T12:00:00.000Z' } }])
  })
  it('"em andamento" não grava data de resposta', async () => {
    const { repo, respostas } = repoFalso()
    expect(await responderSolicitacao(repo, 'celio', { id: 'p1', estado: 'em_andamento', resposta: '' }, AGORA, ENV)).toEqual({ ok: true })
    expect(respostas[0].dados).toMatchObject({ estado: 'em_andamento', resposta: null, respondidaEm: null })
  })
  it('quem não é o encarregado não responde nem consulta o pedido', async () => {
    let leu = false
    const { repo, respostas } = repoFalso({ estadoDe: async () => { leu = true; return 'aberta' } })
    expect(await responderSolicitacao(repo, 'ana', { id: 'p1', estado: 'atendida', resposta: 'x' }, AGORA, ENV)).toEqual({ ok: false, erro: ERRO_FILA_NEGADA })
    expect(leu).toBe(false)
    expect(respostas).toEqual([])
  })
  it('pedido que não existe', async () => {
    const { repo } = repoFalso({ estadoDe: async () => null })
    expect(await responderSolicitacao(repo, 'celio', { id: 'x', estado: 'atendida', resposta: 'x' }, AGORA, ENV)).toEqual({ ok: false, erro: ERRO_RESPOSTA_NAO_ACHEI })
  })
  it('resposta final não muda depois de dada', async () => {
    for (const estado of ['atendida', 'negada'] as const) {
      const { repo, respostas } = repoFalso({ estadoDe: async () => estado })
      expect(await responderSolicitacao(repo, 'celio', { id: 'p1', estado: 'atendida', resposta: 'outra' }, AGORA, ENV), estado).toEqual({ ok: false, erro: ERRO_RESPOSTA_JA_FINAL })
      expect(respostas).toEqual([])
    }
  })
  it('se outro respondeu no meio do caminho, o banco recusa e a tela avisa', async () => {
    const { repo } = repoFalso({ responder: async () => false })
    expect(await responderSolicitacao(repo, 'celio', { id: 'p1', estado: 'atendida', resposta: 'x' }, AGORA, ENV)).toEqual({ ok: false, erro: ERRO_RESPOSTA_JA_FINAL })
  })
  it('resposta final sem texto é recusada', async () => {
    const { repo, respostas } = repoFalso()
    expect((await responderSolicitacao(repo, 'celio', { id: 'p1', estado: 'negada', resposta: '' }, AGORA, ENV)).ok).toBe(false)
    expect(respostas).toEqual([])
  })
})
