'use client'

import { useEffect, useState } from 'react'
import { contarAparelhosConfirmados } from '@/services/segundoFator'

// Diz se falta cadastrar o segundo aparelho. Só confere quando `ativo` (o menu aberto), uma vez por abertura.
// Sem resposta (rede, erro), não avisa: melhor calar do que alarmar à toa.
export function useFaltaSegundoAparelho(ativo: boolean, contar: () => Promise<number | null> = contarAparelhosConfirmados): boolean {
  const [falta, setFalta] = useState(false)
  useEffect(() => {
    if (!ativo) return
    let cancelado = false
    void contar().then((n) => {
      if (!cancelado) setFalta(n !== null && n < 2)
    })
    return () => {
      cancelado = true
    }
  }, [ativo, contar])
  return falta
}
