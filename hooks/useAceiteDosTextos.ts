'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { aceitarTextosAcao } from '@/app/aceite/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { ERRO_SEM_MARCAR } from '@/lib/legal/aceite'

export type AcaoAceitarTextos = typeof aceitarTextosAcao
export const ACAO_ACEITAR_TEXTOS: AcaoAceitarTextos = aceitarTextosAcao

// Estado da tela de aceite: as duas caixas de marcar, o erro em português e o envio. Deu certo: segue para o Levia.
export function useAceiteDosTextos(acao: AcaoAceitarTextos) {
  const router = useRouter()
  const [aceito, setAceito] = useState(false)
  const [pelosFilhos, setPelosFilhos] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function enviar() {
    if (enviando) return
    if (!aceito) {
      setErro(ERRO_SEM_MARCAR)
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      const r = await comLimite(acao({ aceito, pelosFilhos }))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      router.replace('/')
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setEnviando(false)
    }
  }

  return { aceito, setAceito, pelosFilhos, setPelosFilhos, enviando, erro, enviar }
}
