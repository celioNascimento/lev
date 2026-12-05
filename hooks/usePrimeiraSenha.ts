'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { escolherPrimeiraSenhaAcao } from '@/app/seguranca/primeira-senha/acoes'
import { validarNovaSenha } from '@/lib/auth/senha'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

export type AcaoPrimeiraSenha = typeof escolherPrimeiraSenhaAcao
export const ACAO_PRIMEIRA_SENHA: AcaoPrimeiraSenha = escolherPrimeiraSenhaAcao

// Primeiro acesso do filho: escolhe a própria senha. Deu certo: o Levia segue para o passo do código de segurança.
export function usePrimeiraSenha(acao: AcaoPrimeiraSenha) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function escolher(nova: string, confirmacao: string) {
    if (enviando) return
    const invalido = validarNovaSenha(nova, confirmacao)
    if (invalido) {
      setErro(invalido)
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      const r = await comLimite(acao({ nova, confirmacao }))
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

  return { enviando, erro, escolher }
}
