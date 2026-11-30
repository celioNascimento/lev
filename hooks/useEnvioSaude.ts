'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

type Resposta = { ok: true } | { ok: false; erro: string }

// Envia um formulário ao servidor e mostra erro ou confirmação. Recarrega os dados no sucesso.
// Se a conexão cair ou o servidor não responder, mostra um aviso e libera o botão (nunca fica em "Salvando…" para sempre).
export function useEnvioSaude<T>(acao: (dados: T) => Promise<Resposta>) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvou, setSalvou] = useState(false)

  async function enviar(dados: T): Promise<boolean> {
    if (enviando) return false
    setEnviando(true); setErro(null); setSalvou(false)
    try {
      const r = await comLimite(acao(dados))
      if (!r.ok) { setErro(r.erro); return false }
      setSalvou(true)
      router.refresh()
      return true
    } catch (e) {
      setErro(mensagemDeFalha(e))
      return false
    } finally {
      setEnviando(false)
    }
  }
  return { enviando, erro, salvou, enviar }
}
