'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export type AcaoGuardarItemId = (e: { itemId: string }) => Promise<{ ok: true } | { ok: false; erro: string }>

// Estado do campo "Item ID": guarda, mostra o erro em português e limpa o campo quando dá certo.
export function useGuardarItemId(acao: AcaoGuardarItemId) {
  const router = useRouter()
  const [itemId, setItemId] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [guardou, setGuardou] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  async function guardar() {
    if (ocupado) return
    setErro(null)
    setGuardou(false)
    if (!itemId.trim()) {
      setErro('Cole o Item ID do banco.')
      return
    }
    setOcupado(true)
    try {
      const r = await acao({ itemId })
      if (!r.ok) setErro(r.erro)
      else {
        setGuardou(true)
        setItemId('')
        router.refresh()
      }
    } catch {
      setErro('Não foi possível guardar agora. Tente de novo em instantes.')
    } finally {
      setOcupado(false)
    }
  }

  return { itemId, setItemId, erro, guardou, ocupado, guardar }
}
