'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { confirmarPedidoAcao, recusarPedidoAcao } from '@/app/seguranca/muse/pedidos-acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

export type AcoesDosPedidos = { confirmar: typeof confirmarPedidoAcao; recusar: typeof recusarPedidoAcao }
export const ACOES_DOS_PEDIDOS: AcoesDosPedidos = { confirmar: confirmarPedidoAcao, recusar: recusarPedidoAcao }

// Confirmar ou recusar um pedido do Muse. Um pedido por vez: enquanto um está sendo decidido, os botões ficam parados.
export function usePedidosDoMuse(acoes: AcoesDosPedidos) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function decidir(id: string, qual: 'confirmar' | 'recusar', quemVe?: string) {
    if (ocupado) return
    setOcupado(id)
    setErro(null)
    try {
      const r = await comLimite(qual === 'confirmar' ? (quemVe === undefined ? acoes.confirmar(id) : acoes.confirmar(id, quemVe)) : acoes.recusar(id))
      if (!r.ok) setErro(r.erro)
      // Com sucesso ou não, recarrega: o pedido pode ter sumido (decidido, vencido) e a lista precisa refletir o banco.
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(null)
    }
  }

  return { ocupado, erro, confirmar: (id: string, quemVe?: string) => decidir(id, 'confirmar', quemVe), recusar: (id: string) => decidir(id, 'recusar') }
}
