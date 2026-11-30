'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Resposta } from '@/services/importacao'

// Desfazer um lote pede uma segunda confirmação: o primeiro toque só mostra "Apagar mesmo?".
export function useDesfazerImportacao(desfazer: (id: string) => Promise<Resposta<null>>) {
  const router = useRouter()
  const [pedindo, setPedindo] = useState<string | null>(null)
  const [apagando, setApagando] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function apagar(id: string) {
    if (apagando) return
    setApagando(id); setErro(null)
    const r = await desfazer(id)
    setApagando(null)
    if (!r.ok) { setErro(r.erro); return }
    setPedindo(null)
    router.refresh()
  }

  return { pedindo, pedir: setPedindo, apagando, erro, apagar }
}
