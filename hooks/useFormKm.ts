'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }

export type DadosFormKm = { data: string; km: string }
export type AcaoKm = (d: DadosFormKm & { veiculoId: string }) => Promise<Resposta>

// Estado do formulário "Atualizar km": a data (hoje, editável) e o km do painel. Limpa o km depois de salvar.
export function useFormKm({ veiculoId, hoje, registrar, aoSalvar }: { veiculoId: string; hoje: string; registrar: AcaoKm; aoSalvar?: () => void }) {
  const [data, setData] = useState(hoje)
  const [km, setKm] = useState('')
  const envio = useEnvioSaude((d: DadosFormKm) => registrar({ ...d, veiculoId }))

  async function enviar() {
    const ok = await envio.enviar({ data, km })
    if (!ok) return
    setKm('')
    aoSalvar?.()
  }

  return { data, setData, km, setKm, enviando: envio.enviando, erro: envio.erro, salvou: envio.salvou, enviar }
}
