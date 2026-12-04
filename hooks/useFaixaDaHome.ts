'use client'

import { useState } from 'react'
import type { FonteAtencao } from '@/lib/home/atencao'
import { alternarFonte } from '@/lib/home/faixa'

type Resposta = { ok: true } | { ok: false; erro: string }

// O estado das chaves "O que entra na faixa de urgência": cada toque já salva. Se o servidor recusar, volta ao que era e mostra o motivo.
// Enquanto uma gravação não termina, novos toques esperam (`pendente`).
export function useFaixaDaHome(inicial: FonteAtencao[], salvar: (fora: FonteAtencao[]) => Promise<Resposta>) {
  const [fora, setFora] = useState(inicial)
  const [pendente, setPendente] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function alternar(id: FonteAtencao) {
    if (pendente) return
    const antes = fora
    const proximo = alternarFonte(fora, id)
    setFora(proximo)
    setErro(null)
    setPendente(true)
    try {
      const r = await salvar(proximo)
      if (!r.ok) {
        setFora(antes)
        setErro(r.erro)
      }
    } catch {
      setFora(antes)
      setErro('Não foi possível salvar agora. Tente de novo em instantes.')
    } finally {
      setPendente(false)
    }
  }

  return { fora, pendente, erro, alternar }
}
