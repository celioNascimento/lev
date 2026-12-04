import { detectarParcela } from '@/lib/financas/cartao'
import { chaveParcela } from '@/lib/projetos/gastos'
import type { RespostaAcao } from './personalizacao'

// Marca uma compra do banco/cartão como gasto de um projeto (e, se a pessoa quiser, de um item do orçamento).
// Nada aqui altera a movimentação: só grava (ou remove) a marca em projeto_gastos.

export type MarcaGasto = { id: string; projetoId: string; itemId: string | null }

export type ProjetoGastosRepo = {
  obterCasaId(): Promise<string | null>
  // Movimentação visível para a pessoa (RLS).
  transacao(id: string): Promise<{ descricao: string; valor: number; contaId: string; contaTipo: 'BANK' | 'CREDIT'; parcela: { atual: number; total: number } | null } | null>
  // O projeto existe e a pessoa o enxerga (RLS).
  projetoExiste(projetoId: string): Promise<boolean>
  // O item existe e pertence a esse projeto.
  itemDoProjeto(itemId: string, projetoId: string): Promise<boolean>
  // A compra (ou a compra parcelada, pela chave) já é de um veículo? Uma compra é de projeto OU de veículo.
  ehDeVeiculo(transacaoId: string, chave: string | null): Promise<boolean>
  marcaDaTransacao(transacaoId: string): Promise<MarcaGasto | null>
  marcaDaChave(chave: string): Promise<MarcaGasto | null>
  criarMarca(m: { casaId: string; projetoId: string; itemId: string | null; transacaoId?: string; chave?: string }): Promise<void>
  atualizarMarca(id: string, projetoId: string, itemId: string | null): Promise<void>
  apagarMarca(id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao marcar gasto do projeto:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// Sem 'upsert' (índices únicos parciais): confere se a marca existe, atualiza ou cria.
async function gravar(repo: ProjetoGastosRepo, existente: MarcaGasto | null, nova: { casaId: string; projetoId: string; itemId: string | null; transacaoId?: string; chave?: string }) {
  if (existente) await repo.atualizarMarca(existente.id, nova.projetoId, nova.itemId)
  else await repo.criarMarca(nova)
}

// Marca uma compra. `todasParcelas`: vale para a compra parcelada inteira (as parcelas já lidas e as que chegarem depois).
export function marcarGastoProjeto(repo: ProjetoGastosRepo, e: { transacaoId: unknown; projetoId: unknown; itemId?: unknown; todasParcelas?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    if (!idValido(e.projetoId)) return { ok: false, erro: 'Escolha o projeto.' }
    const itemId = e.itemId === undefined || e.itemId === null || e.itemId === '' ? null : e.itemId
    if (itemId !== null && !idValido(itemId)) return { ok: false, erro: 'Item não encontrado.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO

    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Compra não encontrada.' }
    // Entrada na conta corrente não é gasto. (No cartão, valor negativo é estorno e pode ser marcado.)
    if (t.contaTipo === 'BANK' && t.valor >= 0) return { ok: false, erro: 'Só dá para marcar compras (saídas).' }
    if (!(await repo.projetoExiste(e.projetoId))) return { ok: false, erro: 'Projeto não encontrado.' }
    if (itemId !== null && !(await repo.itemDoProjeto(itemId, e.projetoId))) return { ok: false, erro: 'Esse item não é deste projeto.' }

    const parcela = t.parcela ?? detectarParcela(t.descricao)
    if (await repo.ehDeVeiculo(e.transacaoId, chaveParcela({ descricao: t.descricao, parcela, contaId: t.contaId }))) return { ok: false, erro: 'Essa compra já é de um veículo. Tire do veículo antes de ligá-la a um projeto.' }
    if (e.todasParcelas === true) {
      const chave = chaveParcela({ descricao: t.descricao, parcela, contaId: t.contaId })
      if (!chave) return { ok: false, erro: 'Essa compra não é parcelada.' }
      // A marca própria desta parcela, se houver, sairia na frente da marca da compra: some.
      const propria = await repo.marcaDaTransacao(e.transacaoId)
      if (propria) await repo.apagarMarca(propria.id)
      await gravar(repo, await repo.marcaDaChave(chave), { casaId, projetoId: e.projetoId, itemId, chave })
      return { ok: true }
    }
    await gravar(repo, await repo.marcaDaTransacao(e.transacaoId), { casaId, projetoId: e.projetoId, itemId, transacaoId: e.transacaoId })
    return { ok: true }
  })
}

// Tira a compra do projeto. Se ela valia por ser de uma compra parcelada, a marca da compra inteira sai (vale para todas as parcelas).
export function desmarcarGastoProjeto(repo: ProjetoGastosRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Compra não encontrada.' }
    const propria = await repo.marcaDaTransacao(e.transacaoId)
    if (propria) await repo.apagarMarca(propria.id)
    const chave = chaveParcela({ descricao: t.descricao, parcela: t.parcela, contaId: t.contaId })
    const daCompra = chave ? await repo.marcaDaChave(chave) : null
    if (daCompra) await repo.apagarMarca(daCompra.id)
    return { ok: true }
  })
}
