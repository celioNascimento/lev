'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { linhasIniciais, montarEnvio, restoDasLinhas, type LinhaDivisao } from '@/lib/financas/divisao'
import type { ParteDividida } from '@/lib/financas/tipos'

type Resposta = { ok: true } | { ok: false; erro: string }
export type DadosDivisao = { total: number; natureza: 'gasto' | 'renda' | null; partes: ParteDividida[] | null; parcelada: boolean; daCompra: boolean }

export type AcoesDivisao = {
  ler: (e: { transacaoId: string }) => Promise<{ ok: true; dados: DadosDivisao } | { ok: false; erro: string }>
  dividir: (e: { transacaoId: string; partes: { grupo: string; sub: string | null; natureza: 'gasto' | 'renda'; valor: number }[]; todasParcelas: boolean }) => Promise<Resposta>
  desfazer: (e: { transacaoId: string }) => Promise<Resposta>
}

const emReais = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const LIMITE_PARTES = 10

// Estado da folha "Dividir": carrega o lançamento, guarda as linhas digitadas (a última sempre é o que falta), salva ou desfaz.
export function useDivisao(transacaoId: string, acoes: AcoesDivisao, aoConcluir?: () => void) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [dados, setDados] = useState<DadosDivisao | null>(null)
  const [linhas, setLinhas] = useState<LinhaDivisao[]>([])
  const [todasParcelas, setTodasParcelas] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const total = dados?.total ?? 0
  const resto = dados ? restoDasLinhas(total, linhas) : 0
  const natureza = dados?.natureza ?? null
  const preview = natureza ? montarEnvio(total, natureza, linhas) : null
  const podeSalvar = Boolean(preview?.ok) && !salvando

  async function abrir() {
    setAberto(true); setCarregando(true); setErro(null); setDados(null)
    const r = await acoes.ler({ transacaoId })
    setCarregando(false)
    if (!r.ok) { setErro(r.erro); return }
    setDados(r.dados)
    setLinhas(linhasIniciais(r.dados.partes, emReais))
    setTodasParcelas(r.dados.parcelada && (r.dados.daCompra || r.dados.partes === null))
  }
  function fechar() { setAberto(false) }

  // Mudar uma linha. Na última só vale categoria/subcategoria (o valor dela é o resto).
  function mudar(i: number, parte: Partial<LinhaDivisao>) {
    setErro(null)
    setLinhas((atual) => atual.map((l, j) => (j === i ? { ...l, ...parte, ...(parte.grupo !== undefined && parte.grupo !== l.grupo ? { sub: '' } : {}) } : l)))
  }
  // A nova parte entra antes da última, que continua completando o resto.
  function adicionar() {
    if (linhas.length >= LIMITE_PARTES) return
    setErro(null)
    setLinhas((atual) => [...atual.slice(0, -1), { grupo: '', sub: '', valor: '' }, atual[atual.length - 1]])
  }
  function remover(i: number) {
    if (linhas.length <= 2) return
    setErro(null)
    setLinhas((atual) => atual.filter((_, j) => j !== i))
  }

  async function salvar() {
    if (!natureza || salvando) return
    const envio = montarEnvio(total, natureza, linhas)
    if (!envio.ok) { setErro(envio.erro); return }
    setSalvando(true); setErro(null)
    const r = await acoes.dividir({ transacaoId, partes: envio.partes, todasParcelas: Boolean(dados?.parcelada) && todasParcelas })
    setSalvando(false)
    if (!r.ok) { setErro(r.erro); return }
    setAberto(false)
    router.refresh()
    aoConcluir?.()
  }

  async function desfazer() {
    if (salvando) return
    setSalvando(true); setErro(null)
    const r = await acoes.desfazer({ transacaoId })
    setSalvando(false)
    if (!r.ok) { setErro(r.erro); return }
    setAberto(false)
    router.refresh()
    aoConcluir?.()
  }

  return { aberto, abrir, fechar, carregando, dados, natureza, total, linhas, resto, mudar, adicionar, remover, todasParcelas, setTodasParcelas, erro, salvando, podeSalvar, salvar, desfazer, jaDividido: Boolean(dados?.partes) }
}
