'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export type AcaoRemoverConexao = (e: { conexaoId: string }) => Promise<{ ok: true } | { ok: false; erro: string }>

// Remover uma conexão que nunca carregou. Pede confirmação antes; o servidor confere de novo.
export function useRemoverConexao(acao: AcaoRemoverConexao) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [removendo, setRemovendo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function remover(conexaoId: string) {
    setErro(null)
    setRemovendo(conexaoId)
    try {
      const r = await acao({ conexaoId })
      if (!r.ok) setErro(r.erro)
      else router.refresh()
    } catch {
      setErro('Não foi possível remover agora. Tente de novo em instantes.')
    } finally {
      setRemovendo(null)
      setConfirmando(null)
    }
  }

  return { confirmando, removendo, erro, pedirConfirmacao: setConfirmando, remover }
}
