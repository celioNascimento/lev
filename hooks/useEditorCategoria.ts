'use client'

import { useRef, useState } from 'react'
import { sugerirTrecho } from '@/lib/financas/estabelecimento'

export type AcoesEditor = {
  corrigir: (e: { transacaoId: string; grupo: string; trecho?: string | null }) => Promise<{ ok: true; afetadas?: number } | { ok: false; erro: string }>
  contar: (trecho: string) => Promise<number>
}

type Etapa = 'escolher' | 'confirmar'

// Estado do "mudar categoria": escolher a categoria, depois decidir se vale para as compras iguais.
export function useEditorCategoria(transacao: { id: string; descricao: string; grupo: string }, acoes: AcoesEditor, aoSalvar: () => void) {
  const [aberto, setAberto] = useState(false)
  const [etapa, setEtapa] = useState<Etapa>('escolher')
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [novoNome, setNovoNome] = useState('')
  const [trecho, setTrecho] = useState(() => sugerirTrecho(transacao.descricao))
  const [semelhantes, setSemelhantes] = useState<number | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

  const grupoFinal = (novoNome.trim() || escolhida || '').trim()

  function abrir() {
    setEtapa('escolher'); setEscolhida(null); setNovoNome(''); setErro(null); setSemelhantes(null)
    setTrecho(sugerirTrecho(transacao.descricao))
    setAberto(true)
  }
  function fechar() {
    if (temporizador.current) clearTimeout(temporizador.current)
    setAberto(false)
  }
  function escolher(grupo: string) { setEscolhida(grupo); setNovoNome(''); setErro(null) }
  function digitarNovo(nome: string) { setNovoNome(nome); if (nome.trim()) setEscolhida(null); setErro(null) }

  async function contar(t: string) {
    setSemelhantes(null)
    setSemelhantes(await acoes.contar(t))
  }
  function continuar() {
    if (!grupoFinal) { setErro('Escolha ou escreva uma categoria.'); return }
    setErro(null); setEtapa('confirmar'); void contar(trecho)
  }
  function voltar() { setEtapa('escolher'); setErro(null) }
  function editarTrecho(t: string) {
    setTrecho(t)
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => void contar(t), 350)
  }

  async function salvar(paraTodas: boolean) {
    if (salvando) return
    setSalvando(true); setErro(null)
    const r = await acoes.corrigir({ transacaoId: transacao.id, grupo: grupoFinal, trecho: paraTodas ? trecho : null })
    setSalvando(false)
    if (!r.ok) { setErro(r.erro); return }
    fechar()
    aoSalvar()
  }

  return { aberto, etapa, escolhida, novoNome, trecho, semelhantes, salvando, erro, grupoFinal, abrir, fechar, escolher, digitarNovo, continuar, voltar, editarTrecho, salvar }
}
