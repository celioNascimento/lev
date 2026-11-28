'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Resposta = { ok: true } | { ok: false; erro: string }

// Envia um formulário da tela de Saúde ao servidor e mostra erro ou confirmação. Recarrega os dados no sucesso.
export function useEnvioSaude<T>(acao: (dados: T) => Promise<Resposta>) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvou, setSalvou] = useState(false)

  async function enviar(dados: T): Promise<boolean> {
    if (enviando) return false
    setEnviando(true); setErro(null); setSalvou(false)
    const r = await acao(dados)
    setEnviando(false)
    if (!r.ok) { setErro(r.erro); return false }
    setSalvou(true)
    router.refresh()
    return true
  }
  return { enviando, erro, salvou, enviar }
}
