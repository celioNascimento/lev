'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { revogarAparelhoAcao } from '@/app/seguranca/widget/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

export type AcoesDosAparelhos = { desconectar: typeof revogarAparelhoAcao }
export const ACOES_DOS_APARELHOS: AcoesDosAparelhos = { desconectar: revogarAparelhoAcao }

// Desconectar em dois passos: tocar em "Desconectar" só pede a confirmação; quem desconecta de verdade é o "Sim, desconectar".
export function useDesconectarAparelho(acoes: AcoesDosAparelhos) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const pedir = (id: string) => {
    if (ocupado) return
    setErro(null)
    setConfirmando(id)
  }
  const cancelar = () => {
    if (!ocupado) setConfirmando(null)
  }

  async function confirmar() {
    if (ocupado || confirmando === null) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(acoes.desconectar(confirmando))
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

  return { confirmando, ocupado, erro, pedir, cancelar, confirmar }
}
