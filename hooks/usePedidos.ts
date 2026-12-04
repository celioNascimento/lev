'use client'

import { useState } from 'react'
import { criarPedidoAcao, responderPedidoAcao, verPedidoAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { Decisao } from '@/lib/quadro/pedidos'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesPedidos = {
  criar: typeof criarPedidoAcao
  ver: typeof verPedidoAcao
  responder: typeof responderPedidoAcao
}

export const ACOES_PEDIDOS: AcoesPedidos = { criar: criarPedidoAcao, ver: verPedidoAcao, responder: responderPedidoAcao }

// Estado dos pedidos de permissão: o formulário do filho e os toques dos adultos (abrir o pedido e responder).
export function usePedidos(acoes: AcoesPedidos, hoje: string) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [dia, setDia] = useState(hoje)
  const [horaInicio, setHoraInicio] = useState('')
  const [local, setLocal] = useState('')
  const [recado, setRecado] = useState('')
  // Os pedidos que o adulto abriu nesta tela e o recado que ele escreveu para cada um.
  const [recados, setRecados] = useState<Record<string, string>>({})

  async function criar() {
    if (await rodar(() => acoes.criar({ titulo, dia, horaInicio, local, recado }) as Promise<Retorno>)) {
      setTitulo(''); setHoraInicio(''); setLocal(''); setRecado(''); setAberto(false)
    }
  }

  return {
    aberto, setAberto, titulo, setTitulo, dia, setDia, horaInicio, setHoraInicio, local, setLocal, recado, setRecado, erro, setErro, ocupado, criar,
    recados, mudarRecado: (id: string, v: string) => setRecados((r) => ({ ...r, [id]: v })),
    ver: (id: string) => rodar(() => acoes.ver(id) as Promise<Retorno>),
    responder: (pedidoId: string, decisao: Decisao, recadoDoAdulto?: string) => rodar(() => acoes.responder({ pedidoId, decisao, recado: recadoDoAdulto }) as Promise<Retorno>),
  }
}
