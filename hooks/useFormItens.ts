'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { DadosPlano } from '@/lib/veiculos/manutencao'

type Resposta = { ok: true } | { ok: false; erro: string }

export type LinhaItem = { chave: string; marcado: boolean; nome: string; km: string; meses: string; proprio: boolean }
export type AcoesItens = { criar: (d: { veiculoId: string; itens: { nome: string; aCadaKm: string; aCadaMeses: string }[] }) => Promise<Resposta> }

const texto = (n: number | null) => (n === null ? '' : String(n))

// Estado de "Confirmar itens": a lista sugerida (você marca e ajusta) mais itens próprios. Só os marcados são criados.
export function useFormItens({ veiculoId, sugestoes, acoes, aoSalvar }: { veiculoId: string; sugestoes: DadosPlano[]; acoes: AcoesItens; aoSalvar?: () => void }) {
  const [linhas, setLinhas] = useState<LinhaItem[]>(sugestoes.map((s, i) => ({ chave: `s${i}`, marcado: true, nome: s.nome, km: texto(s.aCadaKm), meses: texto(s.aCadaMeses), proprio: false })))
  const [proximo, setProximo] = useState(0)
  const envio = useEnvioSaude((d: { veiculoId: string; itens: { nome: string; aCadaKm: string; aCadaMeses: string }[] }) => acoes.criar(d))

  const mudar = (chave: string, parte: Partial<LinhaItem>) => setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, ...parte } : x)))
  const adicionarProprio = () => { setLinhas((l) => [...l, { chave: `p${proximo}`, marcado: true, nome: '', km: '', meses: '', proprio: true }]); setProximo((n) => n + 1) }
  const remover = (chave: string) => setLinhas((l) => l.filter((x) => x.chave !== chave))

  async function enviar() {
    const itens = linhas.filter((l) => l.marcado).map((l) => ({ nome: l.nome, aCadaKm: l.km, aCadaMeses: l.meses }))
    const ok = await envio.enviar({ veiculoId, itens })
    if (ok) aoSalvar?.()
  }
  return { linhas, mudar, adicionarProprio, remover, enviando: envio.enviando, erro: envio.erro, enviar, marcados: linhas.filter((l) => l.marcado).length }
}
