'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Resposta = { ok: true } | { ok: false; erro: string }

// Uma ação de um toque: estado de envio e erro; recarrega os dados no sucesso.
export function useAcaoRapida() {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function executar(f: () => Promise<Resposta>) {
    if (enviando) return
    setEnviando(true); setErro(null)
    const r = await f()
    setEnviando(false)
    if (!r.ok) { setErro(r.erro); return }
    router.refresh()
  }

  return { enviando, erro, executar }
}
