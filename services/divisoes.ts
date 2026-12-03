import { classificar } from '@/lib/financas/classificar'
import { detectarParcela } from '@/lib/financas/cartao'
import { resolverDivisao, validarPartes, type DivisaoSalva } from '@/lib/financas/divisao'
import type { ParteDividida } from '@/lib/financas/tipos'
import { chaveParcela } from '@/lib/projetos/gastos'
import type { RespostaAcao } from './personalizacao'

// Dividir um lançamento em várias categorias (ex.: salário + 13º) e desfazer a divisão.
// O total do lançamento não muda; a gravação é tudo-ou-nada, na função `dividir_lancamento` do banco.

export type LancamentoParaDividir = {
  descricao: string
  valor: number
  contaId: string
  contaTipo: 'BANK' | 'CREDIT'
  categoria: string | null
  data: string
  parcela: { atual: number; total: number } | null
}

export interface DivisoesRepo {
  obterCasaId(): Promise<string | null>
  // Movimentação visível para a pessoa (RLS).
  lancamento(id: string): Promise<LancamentoParaDividir | null>
  // Grava a divisão inteira de uma vez. Com `chave`, vale para a compra parcelada inteira. Erros de regra voltam em `erro`.
  gravar(transacaoId: string, partes: { grupo: string; sub: string | null; natureza: 'gasto' | 'renda'; valor: number }[], chave: string | null): Promise<{ ok: true } | { ok: false; erro: string }>
  // A divisão salva que vale para o lançamento (a dele ou, se não houver, a da compra parcelada) ou null.
  divisaoSalva(transacaoId: string, chave: string | null): Promise<{ divisao: DivisaoSalva; daCompra: boolean } | null>
  // Apaga a divisão deste lançamento e, se houver, a da compra parcelada dele.
  desfazer(transacaoId: string, chave: string | null): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao dividir o lançamento:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

type ParteDeEntrada = { grupo?: unknown; sub?: unknown; natureza?: unknown; valor?: unknown }
export type EntradaDivisao = { transacaoId: unknown; partes: unknown; todasParcelas?: unknown }

export function dividirLancamento(repo: DivisoesRepo, e: EntradaDivisao): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    if (!Array.isArray(e.partes)) return { ok: false, erro: 'Informe as partes da divisão.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO

    const t = await repo.lancamento(e.transacaoId)
    if (!t) return { ok: false, erro: 'Lançamento não encontrado.' }

    const partes = (e.partes as ParteDeEntrada[]).map((p) => ({
      grupo: typeof p.grupo === 'string' ? p.grupo : undefined,
      sub: typeof p.sub === 'string' ? p.sub : null,
      natureza: typeof p.natureza === 'string' ? p.natureza : undefined,
      valor: typeof p.valor === 'number' ? p.valor : undefined,
    }))
    const valida = validarPartes(Math.abs(t.valor), partes)
    if (!valida.ok) return valida
    const natureza = valida.partes[0].natureza

    // Só gasto se divide em categorias de gasto e só entrada em conta em categorias de renda.
    if (natureza === 'renda') {
      if (t.contaTipo !== 'BANK' || t.valor <= 0) return { ok: false, erro: 'Só uma entrada em conta pode ser dividida em categorias de renda.' }
    } else {
      const c = classificar({ id: e.transacaoId, descricao: t.descricao, valor: t.valor, tipo: t.valor < 0 ? 'DEBIT' : 'CREDIT', data: t.data, categoria: t.categoria, contaTipo: t.contaTipo })
      if (c.natureza !== 'gasto') return { ok: false, erro: 'Só um gasto pode ser dividido em categorias de gasto.' }
    }

    let chave: string | null = null
    if (e.todasParcelas === true) {
      chave = chaveParcela({ descricao: t.descricao, parcela: t.parcela ?? detectarParcela(t.descricao), contaId: t.contaId })
      if (!chave) return { ok: false, erro: 'Essa compra não é parcelada.' }
    }

    return repo.gravar(e.transacaoId, valida.partes, chave)
  })
}

// Volta o lançamento a uma categoria só: sai a divisão dele e, se ele é de uma compra parcelada, a da compra inteira.
export function desfazerDivisao(repo: DivisoesRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await repo.lancamento(e.transacaoId)
    if (!t) return { ok: false, erro: 'Lançamento não encontrado.' }
    const chave = chaveParcela({ descricao: t.descricao, parcela: t.parcela ?? detectarParcela(t.descricao), contaId: t.contaId })
    await repo.desfazer(e.transacaoId, chave)
    return { ok: true }
  })
}

export type DivisaoParaEditar = {
  total: number
  // Que tipo de categoria vale para este lançamento: 'gasto', 'renda' ou null (não se divide).
  natureza: 'gasto' | 'renda' | null
  // As partes de hoje (já ajustadas a este lançamento) ou null se ainda não está dividido.
  partes: ParteDividida[] | null
  parcelada: boolean
  // A divisão atual vale para a compra parcelada inteira.
  daCompra: boolean
}

export type RespostaDivisao = { ok: true; dados: DivisaoParaEditar } | { ok: false; erro: string }

// Tudo o que a folha "Dividir" precisa para abrir: o total, o tipo de categoria e as partes de hoje.
export async function lerDivisao(repo: DivisoesRepo, e: { transacaoId: unknown }): Promise<RespostaDivisao> {
  try {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Lançamento não encontrado.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
    const t = await repo.lancamento(e.transacaoId)
    if (!t) return { ok: false, erro: 'Lançamento não encontrado.' }
    const total = Math.abs(t.valor)
    const c = classificar({ id: e.transacaoId, descricao: t.descricao, valor: t.valor, tipo: t.valor < 0 ? 'DEBIT' : 'CREDIT', data: t.data, categoria: t.categoria, contaTipo: t.contaTipo })
    const natureza = c.natureza === 'gasto' ? 'gasto' : t.contaTipo === 'BANK' && t.valor > 0 && (c.natureza === 'entrada' || c.natureza === 'transferencia_propria') ? 'renda' : null
    const chave = chaveParcela({ descricao: t.descricao, parcela: t.parcela ?? detectarParcela(t.descricao), contaId: t.contaId })
    const salva = await repo.divisaoSalva(e.transacaoId, chave)
    const partes = salva ? resolverDivisao(total, salva.divisao) : null
    return { ok: true, dados: { total, natureza, partes, parcelada: chave !== null, daCompra: Boolean(salva?.daCompra) } }
  } catch (err) {
    console.error('falha ao ler a divisão:', err instanceof Error ? err.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível abrir agora. Tente de novo em instantes.' }
  }
}
