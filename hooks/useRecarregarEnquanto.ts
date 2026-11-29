'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

// Enquanto `ativo`, recarrega os dados da tela de tempos em tempos (sem piscar). Para sozinho quando `ativo` vira falso.
export function useRecarregarEnquanto(ativo: boolean, intervaloMs = 15_000) {
  const router = useRouter()
  useEffect(() => {
    if (!ativo) return
    const id = setInterval(() => router.refresh(), intervaloMs)
    return () => clearInterval(id)
  }, [ativo, intervaloMs, router])
}
