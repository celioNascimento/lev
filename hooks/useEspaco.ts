'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Espaco } from '@/lib/espaco/espaco'
import { gravarEspacoNoNavegador } from '@/lib/espaco/navegador'

// Estado do seletor Tudo/Meu/Família. Guarda a escolha no cookie e pede ao servidor para refazer a tela.
export function useEspaco(inicial: Espaco) {
  const router = useRouter()
  const [espaco, setEspaco] = useState<Espaco>(inicial)

  function escolher(novo: Espaco) {
    if (novo === espaco) return
    gravarEspacoNoNavegador(novo)
    setEspaco(novo)
    router.refresh()
  }

  return { espaco, escolher }
}
