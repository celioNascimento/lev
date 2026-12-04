'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesCnh = { adicionar: (d: { venceEm: string }) => Promise<Resposta> }

// Estado do cadastro da CNH: só a data de validade.
export function useFormCnh({ acoes, aoSalvar }: { acoes: AcoesCnh; aoSalvar?: () => void }) {
  const [data, setData] = useState('')
  const envio = useEnvioSaude((d: { venceEm: string }) => acoes.adicionar(d))
  async function enviar() {
    const ok = await envio.enviar({ venceEm: data })
    if (ok) aoSalvar?.()
  }
  return { data, setData, enviando: envio.enviando, erro: envio.erro, enviar }
}
