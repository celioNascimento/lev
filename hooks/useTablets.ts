'use client'

import { useState } from 'react'
import { criarCodigoDoTabletAcao, desligarTabletAcao } from '@/app/familia/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import { textoDoCodigoParaOTablet } from '@/lib/familia/tablet'

export type AcoesTablets = { criarCodigo: typeof criarCodigoDoTabletAcao; desligar: typeof desligarTabletAcao }
export const ACOES_TABLETS: AcoesTablets = { criarCodigo: criarCodigoDoTabletAcao, desligar: desligarTabletAcao }

export type CodigoMostrado = { nome: string; codigo: string; expiraEm: string }

// Parear um tablet: pede o nome, gera o código e mostra UMA vez (o código não fica guardado em lugar nenhum). Desligar é um toque.
export function useTablets(acoes: AcoesTablets) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [novo, setNovo] = useState<CodigoMostrado | null>(null)
  const [copiado, setCopiado] = useState(false)

  function abrir() {
    setErro(null); setNome(''); setNovo(null); setCopiado(false); setAberto(true)
  }
  function fechar() {
    setErro(null); setAberto(false); setNovo(null)
  }

  async function gerar() {
    const ok = await rodar(async () => {
      const r = await acoes.criarCodigo({ nome })
      if (r.ok) setNovo({ nome: r.nome, codigo: r.codigo, expiraEm: r.expiraEm })
      return r.ok ? { ok: true as const } : r
    })
    if (ok) setAberto(false)
  }

  async function copiar() {
    if (!novo) return
    try {
      await navigator.clipboard.writeText(textoDoCodigoParaOTablet(novo.codigo))
      setCopiado(true)
    } catch {
      setErro('Não deu para copiar. Leia o código na tela e digite no tablet.')
    }
  }

  return { aberto, nome, setNome, novo, copiado, erro, ocupado, abrir, fechar, gerar, copiar, desligar: (id: string) => rodar(() => acoes.desligar(id)) }
}
