'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

type Resposta = { ok: true } | { ok: false; erro: string }

// Roda uma ação do servidor por vez: trava os botões enquanto espera, mostra o erro (ou a falha de conexão) e recarrega os dados no sucesso.
export function useRodarAcao() {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [, iniciar] = useTransition()

  async function rodar(f: () => Promise<Resposta>): Promise<boolean> {
    if (ocupado) return false
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(f())
      if (!r.ok) {
        setErro(r.erro)
        return false
      }
      iniciar(() => router.refresh())
      return true
    } catch (e) {
      setErro(mensagemDeFalha(e))
      return false
    } finally {
      setOcupado(false)
    }
  }

  return { rodar, erro, setErro, ocupado }
}
