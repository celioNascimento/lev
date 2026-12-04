'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export const LIMPAR_COPIA_MS = 30_000
const AVISO_MS = 2_000

async function escrever(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    return false
  }
}

// Copia para a área de transferência e a LIMPA depois de 30 s (só funciona com o app aberto; em segundo plano o sistema pode não deixar).
// Ao sair da tela, limpa na hora o que ainda estiver pendente.
export function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const limpeza = useRef<ReturnType<typeof setTimeout> | null>(null)
  const aviso = useRef<ReturnType<typeof setTimeout> | null>(null)

  const limparAgora = useCallback(() => {
    if (limpeza.current) {
      clearTimeout(limpeza.current)
      limpeza.current = null
      void escrever('')
    }
  }, [])

  useEffect(() => {
    return () => {
      limparAgora()
      if (aviso.current) clearTimeout(aviso.current)
    }
  }, [limparAgora])

  const copiar = useCallback(
    async (texto: string, rotulo: string) => {
      if (limpeza.current) clearTimeout(limpeza.current)
      if (aviso.current) clearTimeout(aviso.current)
      const ok = await escrever(texto)
      if (!ok) {
        setErro('Não consegui copiar. Toque em "Mostrar" e copie à mão.')
        setCopiado(null)
        return
      }
      setErro(null)
      setCopiado(rotulo)
      limpeza.current = setTimeout(() => {
        limpeza.current = null
        void escrever('')
      }, LIMPAR_COPIA_MS)
      aviso.current = setTimeout(() => setCopiado(null), AVISO_MS)
    },
    [],
  )

  return { copiar, copiado, erro, limparAgora }
}
