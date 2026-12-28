import { describe, expect, it, vi } from 'vitest'
import { FERRAMENTAS } from '@/lib/mcp/ferramentas'
import { ERRO_ESCRITAS_DIRETAS, ESCRITAS_DIRETAS_POR_HORA } from '@/lib/mcp/limite'
import type { Lembrete } from '@/lib/quadro/lembretes'
import type { Tarefa } from '@/lib/quadro/tarefas'
import { ErroDeUso } from './mcp-leituras'
import { FERRAMENTAS_DO_QUADRO, TEXTOS_DE_FEITO, escreverNoQuadro, type QuadroDoClaude } from './mcp-quadro'

const HOJE = '2026-12-28'
const AGORA = new Date('2026-12-28T15:00:00Z')
const EU = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OUTRO = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const CTX = { userId: EU, casaId: 'casa' }
const ID = '11111111-1111-4111-8111-111111111111'
const MEMBROS = [{ userId: EU, nome: 'Célio', papel: 'adulto' as const }, { userId: OUTRO, nome: 'Giselle', papel: 'adulto' as const }]

const tarefa = (o: Partial<Tarefa> = {}): Tarefa => ({ id: ID, responsavelId: EU, criadoPor: EU, titulo: 'Levar o lixo', materia: null, prazo: HOJE, repeteSemanal: false, privada: false, feitaEm: null, conferidaEm: null, ...o })
const lembrete = (o: Partial<Lembrete> = {}): Lembrete => ({ id: ID, responsavelId: EU, criadoPor: EU, titulo: 'Remédio do gato', dia: HOJE, ancora: HOJE, hora: null, repete: 'nao', daFamilia: false, feitoEm: null, ...o })

function quadroFalso(o: { escritas?: number; item?: boolean; tarefa?: Tarefa | null; lembrete?: Lembrete | null; abertos?: number } = {}) {
  let escritas = o.escritas ?? 0
  const contexto = async () => ({ casaId: 'casa', papel: 'adulto' as const })
  const q = {
    compras: { contexto, contarAbertos: vi.fn(async () => o.abertos ?? 0), inserir: vi.fn(async () => {}), marcar: vi.fn(async () => {}), apagar: vi.fn(), limparComprados: vi.fn() },
    tarefas: { contexto, membros: async () => MEMBROS, tarefa: async () => (o.tarefa === undefined ? tarefa() : o.tarefa), contarAbertas: async () => 0, criar: vi.fn(async () => {}), definirFeita: vi.fn(async () => true), conferir: vi.fn(async () => true), atualizar: vi.fn(), definirPrivada: vi.fn(), apagar: vi.fn() },
    lembretes: { contexto, membros: async () => MEMBROS, lembrete: async () => (o.lembrete === undefined ? lembrete() : o.lembrete), contarAbertos: async () => 0, criar: vi.fn(async () => {}), atualizar: vi.fn(), concluir: vi.fn(async () => true), avancar: vi.fn(async () => true), desfazer: vi.fn(), apagar: vi.fn() },
    itemDaCasa: vi.fn(async () => o.item ?? true),
    contarEscrita: vi.fn(async () => ++escritas),
  }
  return q as typeof q & QuadroDoClaude
}

describe('Quadro direto pelo Claude', () => {
  it('atende exatamente as 6 ferramentas diretas do catálogo', () => {
    expect([...FERRAMENTAS_DO_QUADRO].sort()).toEqual(FERRAMENTAS.filter((f) => f.tipo === 'direta').map((f) => f.nome).sort())
  })

  it('adiciona o item na casa da conexão, em nome da pessoa conectada', async () => {
    const q = quadroFalso()
    expect(await escreverNoQuadro(q, 'adicionar_item_de_compra', CTX, { nome: 'Leite', quantidade: '2' }, HOJE, AGORA)).toEqual({ feito: true, mensagem: TEXTOS_DE_FEITO.adicionar_item_de_compra })
    expect(q.compras.inserir).toHaveBeenCalledWith('casa', EU, expect.objectContaining({ nome: 'Leite', quantidade: '2' }))
  })

  it('campo a mais, nome vazio ou lista cheia: nada entra; entrada errada não gasta o limite', async () => {
    const q = quadroFalso()
    await expect(escreverNoQuadro(q, 'adicionar_item_de_compra', CTX, { nome: 'Leite', casaId: 'outra' }, HOJE, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
    await expect(escreverNoQuadro(q, 'adicionar_item_de_compra', CTX, { nome: '   ' }, HOJE, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
    expect(q.contarEscrita).not.toHaveBeenCalled()
    const cheia = quadroFalso({ abertos: 300 })
    await expect(escreverNoQuadro(cheia, 'adicionar_item_de_compra', CTX, { nome: 'Leite' }, HOJE, AGORA)).rejects.toThrow(/lista está cheia/)
    expect(cheia.compras.inserir).not.toHaveBeenCalled()
  })

  it(`a ${ESCRITAS_DIRETAS_POR_HORA + 1}ª mudança na hora é recusada`, async () => {
    const q = quadroFalso({ escritas: ESCRITAS_DIRETAS_POR_HORA - 1 })
    await escreverNoQuadro(q, 'adicionar_item_de_compra', CTX, { nome: 'Pão' }, HOJE, AGORA)
    await expect(escreverNoQuadro(q, 'adicionar_item_de_compra', CTX, { nome: 'Café' }, HOJE, AGORA)).rejects.toThrow(ERRO_ESCRITAS_DIRETAS)
    expect(q.compras.inserir).toHaveBeenCalledTimes(1)
  })

  it('marcar item: só da lista desta casa', async () => {
    const q = quadroFalso()
    await escreverNoQuadro(q, 'marcar_item_comprado', CTX, { id: ID, comprado: true }, HOJE, AGORA)
    expect(q.compras.marcar).toHaveBeenCalledWith('casa', ID, true, EU)
    const outra = quadroFalso({ item: false })
    await expect(escreverNoQuadro(outra, 'marcar_item_comprado', CTX, { id: ID, comprado: true }, HOJE, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
    expect(outra.compras.marcar).not.toHaveBeenCalled()
  })

  it('a tarefa nasce sempre para a pessoa conectada, sem matéria e pública na casa', async () => {
    const q = quadroFalso()
    await escreverNoQuadro(q, 'criar_tarefa', CTX, { titulo: 'Trocar o filtro', prazo: '2026-12-30' }, HOJE, AGORA)
    expect(q.tarefas.criar).toHaveBeenCalledWith('casa', EU, EU, expect.objectContaining({ titulo: 'Trocar o filtro', prazo: '2026-12-30', materia: null, privada: false }))
    await expect(escreverNoQuadro(q, 'criar_tarefa', CTX, { titulo: 'X', prazo: '2026-12-30', responsavelId: OUTRO }, HOJE, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
  })

  it('marcar tarefa: a própria fecha; a de outra pessoa é recusada', async () => {
    const q = quadroFalso()
    await escreverNoQuadro(q, 'marcar_tarefa_feita', CTX, { id: ID }, HOJE, AGORA)
    expect(q.tarefas.conferir).toHaveBeenCalledWith('casa', ID, EU, AGORA.toISOString(), AGORA.toISOString())
    const deOutro = quadroFalso({ tarefa: tarefa({ responsavelId: OUTRO }) })
    await expect(escreverNoQuadro(deOutro, 'marcar_tarefa_feita', CTX, { id: ID }, HOJE, AGORA)).rejects.toThrow(/Só quem recebeu/)
    expect(deOutro.tarefas.conferir).not.toHaveBeenCalled()
    expect(deOutro.tarefas.definirFeita).not.toHaveBeenCalled()
  })

  it('o lembrete nasce para a pessoa conectada; pode ser da família', async () => {
    const q = quadroFalso()
    await escreverNoQuadro(q, 'criar_lembrete', CTX, { titulo: 'Pagar a Copel', dia: '2027-01-05', daFamilia: true }, HOJE, AGORA)
    expect(q.lembretes.criar).toHaveBeenCalledWith('casa', EU, EU, expect.objectContaining({ titulo: 'Pagar a Copel', dia: '2027-01-05', daFamilia: true }))
  })

  it('marcar lembrete: o que repete vai para a próxima vez; o de outra pessoa é recusado', async () => {
    const semanal = quadroFalso({ lembrete: lembrete({ repete: 'semanal' }) })
    await escreverNoQuadro(semanal, 'marcar_lembrete_feito', CTX, { id: ID }, HOJE, AGORA)
    expect(semanal.lembretes.avancar).toHaveBeenCalledWith('casa', ID, HOJE, '2027-01-04')
    expect(semanal.lembretes.concluir).not.toHaveBeenCalled()
    const deOutro = quadroFalso({ lembrete: lembrete({ responsavelId: OUTRO, daFamilia: true }) })
    await expect(escreverNoQuadro(deOutro, 'marcar_lembrete_feito', CTX, { id: ID }, HOJE, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
  })
})
