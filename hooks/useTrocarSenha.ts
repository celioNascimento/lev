'use client'

import { useState } from 'react'
import { validarNovaSenha } from '@/lib/auth/senha'
import { trocarSenha } from '@/services/autenticacao'

// Estado e comportamento da tela de trocar a senha. A tela só mostra o que este hook devolve.
export function useTrocarSenha() {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [trocou, setTrocou] = useState(false)

  async function trocar(nova: string, confirmacao: string) {
    if (enviando) return
    const invalido = validarNovaSenha(nova, confirmacao)
    if (invalido) {
      setErro(invalido)
      return
    }
    setErro(null)
    setEnviando(true)
    const r = await trocarSenha(nova)
    setEnviando(false)
    if (r.erro) {
      setErro(r.erro)
      return
    }
    setTrocou(true)
  }

  return { enviando, erro, trocou, trocar }
}
