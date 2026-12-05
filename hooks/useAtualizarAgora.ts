'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

export type AcaoAtualizar = () => Promise<{ ok: true } | { ok: false; erro: string }>

type Fase = 'parado' | 'atualizando' | 'pronto'

// Segundos depois do pedido em que a tela se recarrega para mostrar o que o Levia já leu.
const RECARGAS_S = [10, 30, 60]

// Estado do botão "Atualizar agora": pede a leitura (que roda em segundo plano no servidor) e,
// por cerca de um minuto, recarrega a tela para mostrar o resultado.
export function useAtualizarAgora(acao: AcaoAtualizar) {
  const router = useRouter()
  const [fase, setFase] = useState<Fase>('parado')
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (fase !== 'pronto') return
    const ids = RECARGAS_S.map((s) => setTimeout(() => router.refresh(), s * 1000))
    return () => ids.forEach(clearTimeout)
  }, [fase, router])

  async function atualizar() {
    if (fase === 'atualizando') return
    setErro(null)
    setFase('atualizando')
    try {
      const r = await acao()
      if (!r.ok) {
        setErro(r.erro)
        setFase('parado')
        return
      }
      setFase('pronto')
      router.refresh()
    } catch {
      setErro('Não foi possível atualizar agora. Tente de novo em instantes.')
      setFase('parado')
    }
  }

  return { fase, erro, ocupado: fase === 'atualizando', atualizar }
}
