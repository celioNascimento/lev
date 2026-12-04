'use client'

import { useEffect } from 'react'

export const TEMPO_BLOQUEIO_MS = 5 * 60 * 1000

// Trava o cofre sozinho: depois de `ms` sem toque, tecla ou rolagem, e quando o app volta do segundo plano depois de mais que `ms`.
export function useAutoBloqueio(ativo: boolean, aoBloquear: () => void, ms: number = TEMPO_BLOQUEIO_MS) {
  useEffect(() => {
    if (!ativo) return
    let relogio: ReturnType<typeof setTimeout> | undefined
    let saiuEm: number | null = null
    const armar = () => {
      clearTimeout(relogio)
      relogio = setTimeout(aoBloquear, ms)
    }
    const aoVisibilidade = () => {
      if (document.visibilityState === 'hidden') {
        saiuEm = Date.now()
        return
      }
      if (saiuEm !== null && Date.now() - saiuEm >= ms) aoBloquear()
      else armar()
      saiuEm = null
    }
    const eventos = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const
    for (const e of eventos) window.addEventListener(e, armar, { passive: true })
    document.addEventListener('visibilitychange', aoVisibilidade)
    armar()
    return () => {
      clearTimeout(relogio)
      for (const e of eventos) window.removeEventListener(e, armar)
      document.removeEventListener('visibilitychange', aoVisibilidade)
    }
  }, [ativo, aoBloquear, ms])
}
