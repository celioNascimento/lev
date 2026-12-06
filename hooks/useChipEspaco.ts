'use client'

import { useEffect, useRef, useState } from 'react'
import { useEspaco } from '@/hooks/useEspaco'
import type { Espaco } from '@/lib/espaco/espaco'

// Quanto tempo o nome do espaço fica à vista depois de trocar.
export const MS_DO_AVISO = 2000

// Estado do chip do espaço (Tudo/Meu/Família): a lista aberta ou fechada e o aviso com o nome, que some sozinho.
// A escolha em si (cookie e refazer a tela) fica no useEspaco. Só estado, nada de tela.
export function useChipEspaco(inicial: Espaco) {
  const { espaco, escolher } = useEspaco(inicial)
  const [aberto, setAberto] = useState(false)
  const [aviso, setAviso] = useState(false)
  const raiz = useRef<HTMLDivElement | null>(null)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current)
    },
    [],
  )

  // Com a lista aberta: tocar fora ou apertar Esc fecha.
  useEffect(() => {
    if (!aberto) return
    const aoTocar = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false)
    }
    const aoApertar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', aoTocar)
    document.addEventListener('keydown', aoApertar)
    return () => {
      document.removeEventListener('pointerdown', aoTocar)
      document.removeEventListener('keydown', aoApertar)
    }
  }, [aberto])

  function alternar() {
    setAviso(false)
    setAberto((a) => !a)
  }

  function trocar(novo: Espaco) {
    setAberto(false)
    if (novo === espaco) return
    escolher(novo)
    setAviso(true)
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => setAviso(false), MS_DO_AVISO)
  }

  return { espaco, aberto, aviso, raiz, alternar, trocar }
}
