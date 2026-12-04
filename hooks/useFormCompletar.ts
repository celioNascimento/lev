'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }

export type DadosCompletar = { gastoId: string; veiculoId: string; data: string; quantidade: string; km: string; tanqueCheio: boolean }
export type AcoesCompletar = { completar: (d: DadosCompletar) => Promise<Resposta> }

// Estado do "Para completar": a compra de combustível já marcada ganha litros e km (a data vem da compra).
export function useFormCompletar({ gastoId, veiculoId, dataCompra, acoes, aoSalvar }: { gastoId: string; veiculoId: string; dataCompra: string; acoes: AcoesCompletar; aoSalvar?: () => void }) {
  const [data, setData] = useState(dataCompra)
  const [quantidade, setQuantidade] = useState('')
  const [km, setKm] = useState('')
  const [tanqueCheio, setTanqueCheio] = useState(true)
  const envio = useEnvioSaude((d: DadosCompletar) => acoes.completar(d))

  async function enviar() {
    const ok = await envio.enviar({ gastoId, veiculoId, data, quantidade, km, tanqueCheio })
    if (ok) aoSalvar?.()
  }
  return { data, setData, quantidade, setQuantidade, km, setKm, tanqueCheio, setTanqueCheio, enviando: envio.enviando, erro: envio.erro, enviar }
}
