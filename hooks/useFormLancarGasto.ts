'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { tipoSugerido, type TipoGasto } from '@/lib/veiculos/gastos'

type Resposta = { ok: true } | { ok: false; erro: string }

export type DadosLancarGasto = { veiculoId: string; tipo: TipoGasto; valor: string; data: string; descricao?: string; foraDaMedia: boolean }
export type AcoesLancarGasto = { lancar: (d: DadosLancarGasto) => Promise<Resposta> }

// Estado do formulário "Lançar gasto" (dinheiro ou outro meio fora do banco). Limpa valor e descrição ao salvar.
export function useFormLancarGasto({ veiculoId, hoje, acoes, aoSalvar }: { veiculoId: string; hoje: string; acoes: AcoesLancarGasto; aoSalvar?: () => void }) {
  const [tipo, setTipo] = useState<TipoGasto>(tipoSugerido({ sub: null, descricao: '' }))
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje)
  const [descricao, setDescricao] = useState('')
  const [fora, setFora] = useState(false)
  const envio = useEnvioSaude((d: DadosLancarGasto) => acoes.lancar(d))

  async function enviar() {
    const ok = await envio.enviar({ veiculoId, tipo, valor, data, ...(descricao.trim() ? { descricao: descricao.trim() } : {}), foraDaMedia: fora })
    if (!ok) return
    setValor(''); setDescricao(''); setFora(false)
    aoSalvar?.()
  }
  return { tipo, setTipo, valor, setValor, data, setData, descricao, setDescricao, fora, setFora, enviando: envio.enviando, erro: envio.erro, enviar }
}
