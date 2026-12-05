'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ERRO_OPEN_FINANCE_SEM_MARCAR } from '@/lib/legal/open-finance'

export type AcaoGuardarItemId = (e: { itemId: string; aceite: boolean }) => Promise<{ ok: true } | { ok: false; erro: string }>

// Estado do campo "Item ID": guarda, mostra o erro em português e limpa o campo quando dá certo.
export function useGuardarItemId(acao: AcaoGuardarItemId) {
  const router = useRouter()
  const [itemId, setItemId] = useState('')
  const [aceite, setAceite] = useState(false)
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
    if (!aceite) {
      setErro(ERRO_OPEN_FINANCE_SEM_MARCAR)
      return
    }
    setOcupado(true)
    try {
      const r = await acao({ itemId, aceite })
      if (!r.ok) setErro(r.erro)
      else {
        setGuardou(true)
        setItemId('')
        setAceite(false)
        router.refresh()
      }
    } catch {
      setErro('Não foi possível guardar agora. Tente de novo em instantes.')
    } finally {
      setOcupado(false)
    }
  }

  return { itemId, setItemId, aceite, setAceite, erro, guardou, ocupado, guardar }
}
