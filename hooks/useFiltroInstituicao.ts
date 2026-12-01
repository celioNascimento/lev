'use client'

import { useState } from 'react'

// A instituição escolhida no filtro de "Suas aplicações". Vazio = todas.
export function useFiltroInstituicao() {
  const [escolhida, setEscolhida] = useState<string | null>(null)
  return { escolhida, escolher: setEscolhida }
}
