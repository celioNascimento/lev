'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { registrarPerguntador, type EscolhaDeEspaco } from '@/lib/espaco/com-espaco'

// Estado da folha "Em qual espaço?". Quando uma ação de criar roda em "Tudo", a folha abre e a ação espera a escolha.
export function usePerguntaEspaco() {
  const [aberta, setAberta] = useState(false)
  const resolver = useRef<((e: EscolhaDeEspaco | null) => void) | null>(null)

  const responder = useCallback((escolha: EscolhaDeEspaco | null) => {
    resolver.current?.(escolha)
    resolver.current = null
    setAberta(false)
  }, [])

  useEffect(() => {
    return registrarPerguntador(
      () =>
        new Promise((resolve) => {
          resolver.current?.(null)
          resolver.current = resolve
          setAberta(true)
        }),
    )
  }, [])

  return { aberta, responder }
}
