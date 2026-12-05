'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { responderSolicitacaoAcao } from '@/app/titular/fila/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { ERRO_RESPOSTA_ESTADO, type EstadoDeResposta } from '@/lib/privacidade/solicitacoes'

export type AcoesFila = { responder: typeof responderSolicitacaoAcao }
export const ACOES_FILA: AcoesFila = { responder: responderSolicitacaoAcao }

// Responder um pedido da fila (situação + texto). Um por pedido; o servidor confere que é o encarregado e que o pedido ainda está em aberto.
export function useResponderTitular(acoes: AcoesFila, id: string) {
  const router = useRouter()
  const [estado, setEstado] = useState<EstadoDeResposta | ''>('')
  const [resposta, setResposta] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function responder() {
    if (ocupado) return
    setErro(null)
    if (estado === '') return setErro(ERRO_RESPOSTA_ESTADO)
    setOcupado(true)
    try {
      const r = await comLimite(acoes.responder({ id, estado, resposta }))
      if (!r.ok) setErro(r.erro)
      else router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  return { estado, setEstado, resposta, setResposta, ocupado, erro, responder }
}
