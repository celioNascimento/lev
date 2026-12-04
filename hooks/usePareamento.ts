'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { parearTabletAcao } from '@/app/tablet/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { codigoDoTabletComFormatoValido } from '@/lib/familia/tablet'

export type AcaoParear = typeof parearTabletAcao
export const ACAO_PAREAR: AcaoParear = parearTabletAcao

// Parear o tablet: confere o formato aqui (barato) e o servidor confere de novo. Deu certo: o servidor já entrou com o login do tablet; segue para o Quadro.
export function usePareamento(acao: AcaoParear) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function parear(codigo: string) {
    if (enviando) return
    if (!codigoDoTabletComFormatoValido(codigo)) {
      setErro('O código tem 8 letras e números, como ABCD-EFGH. Confira e tente de novo.')
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      const r = await comLimite(acao({ codigo }))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      router.replace('/quadro')
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setEnviando(false)
    }
  }

  return { enviando, erro, parear }
}
