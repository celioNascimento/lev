'use client'

import { useSyncExternalStore } from 'react'
import { ESPACO_PADRAO, type Espaco } from '@/lib/espaco/espaco'
import { lerEspacoDoNavegador } from '@/lib/espaco/navegador'

const nuncaAvisa = () => () => {}

// O espaço (Tudo/Meu/Família) que a pessoa escolheu neste aparelho, lido do cookie.
// Na primeira pintura usa o padrão (igual ao do servidor) e logo corrige, sem erro de hidratação.
export function useEspacoAtual(): Espaco {
  return useSyncExternalStore(nuncaAvisa, lerEspacoDoNavegador, () => ESPACO_PADRAO)
}
