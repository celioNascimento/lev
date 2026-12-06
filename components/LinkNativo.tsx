'use client'

import { useLinkNativo } from '@/hooks/useLinkNativo'

// Não desenha nada: só liga a escuta dos links do app Android (veja hooks/useLinkNativo.ts).
export function LinkNativo() {
  useLinkNativo()
  return null
}
