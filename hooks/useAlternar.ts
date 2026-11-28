'use client'

import { useState } from 'react'

// Abre e fecha um bloco (lista que aparece ao tocar). Só estado, nada de tela.
export function useAlternar(inicial = false) {
  const [aberto, setAberto] = useState(inicial)
  return { aberto, alternar: () => setAberto((a) => !a) }
}
