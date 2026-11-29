'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { mensagemErroWidget } from '@/lib/pluggy-connect'

export type AcoesConectarBanco = {
  pedirToken: () => Promise<{ ok: true; token: string } | { ok: false; erro: string }>
  guardar: (e: { itemId: string }) => Promise<{ ok: true } | { ok: false; erro: string }>
}

type Fase = 'parado' | 'pedindo' | 'aberto' | 'guardando' | 'pronto'

// Estado do botão "Conectar banco": pede o token curto, abre o widget, e quando ele termina
// manda o id da conexão para o servidor guardar. Quem confere tudo é o servidor.
export function useConectarBanco(acoes: AcoesConectarBanco) {
  const router = useRouter()
  const [fase, setFase] = useState<Fase>('parado')
  const [token, setToken] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function abrir() {
    if (fase === 'pedindo' || fase === 'aberto' || fase === 'guardando') return
    setErro(null)
    setFase('pedindo')
    const r = await acoes.pedirToken()
    if (!r.ok) { setErro(r.erro); setFase('parado'); return }
    setToken(r.token)
    setFase('aberto')
  }

  async function concluir(itemId: string) {
    setToken(null) // fecha o widget
    setFase('guardando')
    const r = await acoes.guardar({ itemId })
    if (!r.ok) { setErro(r.erro); setFase('parado'); return }
    setFase('pronto')
    router.refresh()
  }

  // A pessoa fechou o widget sem terminar. Depois de concluir, o widget também avisa que fechou: ignora.
  function fechar() {
    if (fase !== 'aberto') return
    setToken(null)
    setFase('parado')
  }

  function falhou(codigo?: string) {
    setToken(null)
    setErro(mensagemErroWidget(codigo))
    setFase('parado')
  }

  return { fase, token, erro, ocupado: fase === 'pedindo' || fase === 'aberto' || fase === 'guardando', abrir, concluir, fechar, falhou }
}
