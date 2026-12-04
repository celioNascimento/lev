'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { TipoGasto } from '@/lib/veiculos/gastos'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesVeiculo = {
  marcar: (d: { transacaoId: string; veiculoId: string; tipo: TipoGasto; foraDaMedia: boolean; todasParcelas: boolean }) => Promise<Resposta>
  desmarcar: (d: { transacaoId: string }) => Promise<Resposta>
}

// Marca uma compra como gasto de um veículo (ou tira dele). Só estado de envio e erro; recarrega os dados no sucesso.
export function useMarcarVeiculo(transacaoId: string, acoes: AcoesVeiculo, aoConcluir: () => void) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function rodar(f: () => Promise<Resposta>) {
    if (enviando) return
    setEnviando(true); setErro(null)
    const r = await f()
    setEnviando(false)
    if (!r.ok) { setErro(r.erro); return }
    router.refresh()
    aoConcluir()
  }

  return {
    enviando,
    erro,
    limparErro: () => setErro(null),
    marcar: (veiculoId: string, tipo: TipoGasto, foraDaMedia: boolean, todasParcelas: boolean) => rodar(() => acoes.marcar({ transacaoId, veiculoId, tipo, foraDaMedia, todasParcelas })),
    desmarcar: () => rodar(() => acoes.desmarcar({ transacaoId })),
  }
}
