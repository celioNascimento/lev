'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { aceitarConviteAcao } from '@/app/convite/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { validarAceite } from '@/lib/familia/convite'
import { ERRO_CONVITE_SEM_MARCAR } from '@/lib/legal/aceite'

export type AcaoAceitar = typeof aceitarConviteAcao
export const ACAO_ACEITAR: AcaoAceitar = aceitarConviteAcao

// Aceitar o convite: confere o formulário aqui (barato) e o servidor confere de novo. Deu certo: segue para cadastrar o aparelho de segurança.
export function useAceitarConvite(codigo: string, acao: AcaoAceitar) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function aceitar(dados: { nome: string; email: string; senha: string; confirmacao: string; aceite: boolean }) {
    if (enviando) return
    const v = validarAceite(dados)
    if (!v.ok) {
      setErro(v.erro)
      return
    }
    if (!dados.aceite) {
      setErro(ERRO_CONVITE_SEM_MARCAR)
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      const r = await comLimite(acao({ codigo, ...dados }))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      // O login já foi feito pelo servidor; o Levia leva a pessoa ao passo do aparelho (2º fator).
      router.replace('/')
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setEnviando(false)
    }
  }

  return { enviando, erro, aceitar }
}
