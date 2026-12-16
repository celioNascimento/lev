'use client'

import { useEffect, useState } from 'react'
import { podeGerirFamiliaAcao } from '@/app/familia/acoes'

// A pessoa pode gerir a família? Só confere quando `ativo` (o menu aberto), uma vez por abertura.
// Sem resposta (rede, erro, sem sessão), devolve falso: o ☰ não mostra a linha, em vez de mostrar uma porta que o servidor fecharia.
export function useGerirFamiliaNoMenu(ativo: boolean, conferir: () => Promise<boolean | null> = podeGerirFamiliaAcao): boolean {
  const [pode, setPode] = useState(false)
  useEffect(() => {
    if (!ativo) return
    let cancelado = false
    void conferir()
      .then((v) => {
        if (!cancelado) setPode(v === true)
      })
      .catch(() => {
        if (!cancelado) setPode(false)
      })
    return () => {
      cancelado = true
    }
  }, [ativo, conferir])
  return pode
}
