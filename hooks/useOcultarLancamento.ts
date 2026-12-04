'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { erroDaOcultacao, primeiroDia, ultimoDia, atalhosDeData } from '@/lib/financas/ocultar'
import type { DadosParaOcultar, RespostaAbrirOcultacao } from '@/services/ocultacoes'

type Resposta = { ok: true } | { ok: false; erro: string }

export type AcoesOcultar = {
  abrir: (e: { transacaoId: string }) => Promise<RespostaAbrirOcultacao>
  ocultar: (e: { transacaoId: string; casaToda: boolean; usuarios: string[]; ate: string }) => Promise<Resposta>
  mostrar: (e: { transacaoId: string }) => Promise<Resposta>
}

// Estado da folha "Ocultar por um tempo": carrega o que a folha precisa, guarda a escolha (casa toda ou membros, e a data)
// e grava. Se o lançamento já está oculto por esta pessoa, abre no resumo (Alterar / Mostrar agora).
export function useOcultarLancamento(transacaoId: string, acoes: AcoesOcultar, aoConcluir?: () => void) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [dados, setDados] = useState<DadosParaOcultar | null>(null)
  const [editando, setEditando] = useState(false)
  const [casaToda, setCasaToda] = useState(false)
  const [usuarios, setUsuarios] = useState<string[]>([])
  const [ate, setAte] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const hoje = dados?.hoje ?? ''
  const atalhos = dados ? atalhosDeData(dados.hoje) : []
  const limites = dados ? { min: primeiroDia(dados.hoje), max: ultimoDia(dados.hoje) } : null
  // Já oculto por esta pessoa e ainda não pediu para alterar: mostra o resumo.
  const noResumo = Boolean(dados?.atual) && !editando
  const semOutrasPessoas = Boolean(dados) && (dados?.membros.length ?? 0) === 0

  function preencher(d: DadosParaOcultar) {
    setCasaToda(d.atual?.casaToda ?? false)
    // Só entram na escolha as pessoas que ainda são da casa.
    setUsuarios((d.atual?.usuarios ?? []).filter((id) => d.membros.some((m) => m.id === id)))
    setAte(d.atual?.ate ?? '')
  }

  async function abrir() {
    setAberto(true); setCarregando(true); setErro(null); setDados(null); setEditando(false)
    const r = await acoes.abrir({ transacaoId })
    setCarregando(false)
    if (!r.ok) { setErro(r.erro); return }
    setDados(r.dados)
    preencher(r.dados)
  }
  function fechar() { setAberto(false) }

  // "Casa toda" e membros se excluem: escolher um limpa o outro.
  function alternarCasaToda() {
    setErro(null)
    if (casaToda) { setCasaToda(false); return }
    setCasaToda(true); setUsuarios([])
  }
  function alternarMembro(id: string) {
    setErro(null); setCasaToda(false)
    setUsuarios((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]))
  }
  function mudarData(d: string) { setErro(null); setAte(d) }
  function alterar() { setErro(null); setEditando(true) }
  // Desiste de alterar: volta ao resumo com o que estava salvo.
  function voltar() { setErro(null); setEditando(false); if (dados) preencher(dados) }

  async function salvar() {
    if (!dados || salvando) return
    const e = erroDaOcultacao({ casaToda, usuarios, ate }, dados.hoje)
    if (e) { setErro(e); return }
    setSalvando(true); setErro(null)
    const r = await acoes.ocultar({ transacaoId, casaToda, usuarios: casaToda ? [] : usuarios, ate })
    setSalvando(false)
    if (!r.ok) { setErro(r.erro); return }
    setAberto(false)
    router.refresh()
    aoConcluir?.()
  }

  async function mostrarAgora() {
    if (salvando) return
    setSalvando(true); setErro(null)
    const r = await acoes.mostrar({ transacaoId })
    setSalvando(false)
    if (!r.ok) { setErro(r.erro); return }
    setAberto(false)
    router.refresh()
    aoConcluir?.()
  }

  return { aberto, abrir, fechar, carregando, dados, hoje, atalhos, limites, noResumo, semOutrasPessoas, casaToda, usuarios, ate, alternarCasaToda, alternarMembro, mudarData, alterar, voltar, erro, salvando, salvar, mostrarAgora }
}
