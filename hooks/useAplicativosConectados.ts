'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { desligarConexaoAcao } from '@/app/seguranca/conexoes/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

export type AcoesDasConexoes = { desligar: typeof desligarConexaoAcao }
export const ACOES_DAS_CONEXOES: AcoesDasConexoes = { desligar: desligarConexaoAcao }

// Desligar uma conexão, com confirmação: tocar em Desligar só pergunta; o "Sim, desligar" é que desliga.
export function useAplicativosConectados(acoes: AcoesDasConexoes) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function desligar() {
    if (ocupado || confirmando === null) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(acoes.desligar(confirmando))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      setConfirmando(null)
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  return {
    confirmando,
    pedirDesligar: (id: string) => {
      if (!ocupado) {
        setErro(null)
        setConfirmando(id)
      }
    },
    cancelar: () => {
      if (!ocupado) setConfirmando(null)
    },
    ocupado,
    erro,
    desligar,
  }
}
