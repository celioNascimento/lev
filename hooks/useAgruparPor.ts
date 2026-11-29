'use client'

import { useState } from 'react'
import type { ModoAgrupar } from '@/lib/financas/investimentos'

// Qual forma de somar os investimentos está escolhida. Só estado.
export function useAgruparPor(inicial: ModoAgrupar = 'tipo') {
  const [modo, setModo] = useState<ModoAgrupar>(inicial)
  return { modo, setModo }
}
