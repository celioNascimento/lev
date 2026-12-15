'use client'

import { useEffect, useState } from 'react'
import { contarPedidosAcao } from '@/app/seguranca/muse/pedidos-acoes'

// Quantos pedidos do Muse esperam decisão. Só confere quando `ativo` (o menu aberto), uma vez por abertura.
// Sem resposta (rede, erro, sem sessão), devolve zero: o ☰ não mostra a linha, em vez de alarmar à toa.
export function usePedidosNoMenu(ativo: boolean, contar: () => Promise<number | null> = contarPedidosAcao): number {
  const [pedidos, setPedidos] = useState(0)
  useEffect(() => {
    if (!ativo) return
    let cancelado = false
    void contar()
      .then((n) => {
        if (!cancelado) setPedidos(n ?? 0)
      })
      .catch(() => {
        if (!cancelado) setPedidos(0)
      })
    return () => {
      cancelado = true
    }
  }, [ativo, contar])
  return pedidos
}
