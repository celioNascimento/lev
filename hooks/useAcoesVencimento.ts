'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { renovacaoSugerida } from '@/lib/veiculos/vencimentos'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesVencimento = {
  renovar: (d: { id: string; novaData: string }) => Promise<Resposta>
  corrigir: (d: { id: string; data: string }) => Promise<Resposta>
  criarConta: (d: { id: string; valor: string; data: string }) => Promise<Resposta>
  apagar: (id: string) => Promise<Resposta>
}
export type ModoVencimento = 'renovar' | 'corrigir' | 'conta' | 'apagar'

// Estado de um vencimento já cadastrado: qual ação está aberta (renovar, corrigir a data, criar a conta a pagar ou apagar) e os campos dela.
export function useAcoesVencimento({ vencimento, acoes }: { vencimento: VencimentoVisto; acoes: AcoesVencimento }) {
  const [modo, setModo] = useState<ModoVencimento | null>(null)
  const [data, setData] = useState('')
  const [valor, setValor] = useState('')
  const envio = useEnvioSaude((f: () => Promise<Resposta>) => f())

  function abrir(m: ModoVencimento) {
    setModo(m)
    setData(m === 'renovar' ? renovacaoSugerida(vencimento.venceEm) : vencimento.venceEm)
    setValor('')
  }
  const fechar = () => setModo(null)

  async function confirmar() {
    const id = vencimento.id
    const f = modo === 'renovar' ? () => acoes.renovar({ id, novaData: data })
      : modo === 'corrigir' ? () => acoes.corrigir({ id, data })
      : modo === 'conta' ? () => acoes.criarConta({ id, valor, data })
      : modo === 'apagar' ? () => acoes.apagar(id)
      : null
    if (!f) return
    if (await envio.enviar(f)) fechar()
  }
  return { modo, abrir, fechar, data, setData, valor, setValor, enviando: envio.enviando, erro: envio.erro, confirmar }
}
