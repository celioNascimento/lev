'use client'

import { useState } from 'react'

export type ModoLinha = 'ver' | 'renomear' | 'apagar'

// Em que passo está uma linha de lista editável: só vendo, renomeando ou confirmando a exclusão.
export function useModoLinha() {
  const [modo, setModo] = useState<ModoLinha>('ver')
  return { modo, ver: () => setModo('ver'), renomear: () => setModo('renomear'), apagar: () => setModo('apagar') }
}
