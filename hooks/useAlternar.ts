'use client'

import { useState } from 'react'

// Abre e fecha um bloco (lista que aparece ao tocar, menu, card recolhível). Só estado, nada de tela.
export function useAlternar(inicial = false) {
  const [aberto, setAberto] = useState(inicial)
  return { aberto, alternar: () => setAberto((a) => !a), abrir: () => setAberto(true), fechar: () => setAberto(false) }
}
