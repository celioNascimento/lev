'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

type Resposta = { ok: true } | { ok: false; erro: string }

// Uma ação de um toque: estado de envio e erro; recarrega os dados no sucesso.
// Se a conexão cair ou o servidor não responder, mostra um aviso e libera o botão.
export function useAcaoRapida() {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function executar(f: () => Promise<Resposta>) {
    if (enviando) return
    setEnviando(true); setErro(null)
    try {
      const r = await comLimite(f())
      if (!r.ok) { setErro(r.erro); return }
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setEnviando(false)
    }
  }

  return { enviando, erro, executar }
}
