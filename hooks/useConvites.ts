'use client'

import { useState } from 'react'
import { cancelarConviteAcao, criarConviteAcao } from '@/app/familia/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import { linkDoConvite } from '@/lib/familia/convite'

export type AcoesConvites = { criar: typeof criarConviteAcao; cancelar: typeof cancelarConviteAcao }
export const ACOES_CONVITES: AcoesConvites = { criar: criarConviteAcao, cancelar: cancelarConviteAcao }

// Convite novo: pede o nome, cria e mostra o link UMA vez (o código não fica guardado em lugar nenhum).
export function useConvites(acoes: AcoesConvites) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [novo, setNovo] = useState<{ nome: string; link: string } | null>(null)
  const [copiado, setCopiado] = useState(false)

  function abrir() {
    setErro(null); setNome(''); setNovo(null); setCopiado(false); setAberto(true)
  }
  function fechar() {
    setErro(null); setAberto(false); setNovo(null)
  }

  async function criar() {
    const ok = await rodar(async () => {
      const r = await acoes.criar({ nome })
      if (r.ok) setNovo({ nome: nome.trim(), link: linkDoConvite(window.location.origin, r.codigo) })
      return r.ok ? { ok: true as const } : r
    })
    if (ok) setAberto(false)
  }

  async function copiar() {
    if (!novo) return
    try {
      await navigator.clipboard.writeText(novo.link)
      setCopiado(true)
    } catch {
      setErro('Não deu para copiar. Segure o link para copiar à mão.')
    }
  }

  return { aberto, nome, setNome, novo, copiado, erro, ocupado, abrir, fechar, criar, copiar, cancelar: (id: string) => rodar(() => acoes.cancelar(id)) }
}
