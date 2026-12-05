import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarVeiculoGastosRepo, listarOpcoesVeiculo } from './veiculo-gastos-repo'

type Resp = { data: unknown; error: { code?: string; message: string } | null }
type Chamada = { metodo: string; args: unknown[] }

// Cliente falso que guarda cada chamada da consulta, para conferir os NOMES das colunas (o banco real recusa coluna que não existe).
function cliente(resp: Resp) {
  const chamadas: Chamada[] = []
  const cadeia: Record<string, unknown> = {}
  for (const metodo of ['select', 'eq', 'is', 'order', 'limit']) {
    cadeia[metodo] = (...args: unknown[]) => { chamadas.push({ metodo, args }); return cadeia }
  }
  cadeia.maybeSingle = () => Promise.resolve(resp)
  cadeia.then = (ok: (v: unknown) => unknown) => Promise.resolve(resp).then(ok)
  const db = { from: () => cadeia } as unknown as SupabaseClient
  return { db, chamadas }
}

describe('veículos: a coluna de arquivado é arquivado_em', () => {
  it('as opções para marcar uma compra pedem só os não arquivados por arquivado_em nulo', async () => {
    const { db, chamadas } = cliente({ data: [{ id: 'v1', apelido: 'Carro' }], error: null })
    expect(await listarOpcoesVeiculo(db)).toEqual([{ id: 'v1', apelido: 'Carro' }])
    expect(chamadas).toContainEqual({ metodo: 'is', args: ['arquivado_em', null] })
    expect(chamadas.some((c) => c.args.includes('arquivado'))).toBe(false)
  })

  it('ler o veículo pede arquivado_em e entende data como arquivado', async () => {
    const aberto = cliente({ data: { apelido: 'Carro', arquivado_em: null }, error: null })
    const repoAberto = criarVeiculoGastosRepo(aberto.db, aberto.db)
    expect(await repoAberto.veiculo('v1')).toEqual({ apelido: 'Carro', arquivado: false })
    expect(aberto.chamadas).toContainEqual({ metodo: 'select', args: ['apelido, arquivado_em'] })

    const arquivado = cliente({ data: { apelido: 'Moto', arquivado_em: '2026-12-01T10:00:00Z' }, error: null })
    const repoArquivado = criarVeiculoGastosRepo(arquivado.db, arquivado.db)
    expect(await repoArquivado.veiculo('v2')).toEqual({ apelido: 'Moto', arquivado: true })
  })
})
