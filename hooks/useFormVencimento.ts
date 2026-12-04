'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { ehTipoDoVeiculo, type TipoVencimento } from '@/lib/veiculos/vencimentos'

type Resposta = { ok: true } | { ok: false; erro: string }
export type DadosVencimento = { veiculoId: string; tipo: TipoVencimento; nome: string; venceEm: string }
export type AcoesFormVencimento = { adicionar: (d: DadosVencimento) => Promise<Resposta> }

// Estado do formulário "Novo vencimento" do veículo: tipo (IPVA, licenciamento, seguro ou outro com nome) e data.
export function useFormVencimento({ veiculoId, tipoInicial, acoes, aoSalvar }: { veiculoId: string; tipoInicial: TipoVencimento; acoes: AcoesFormVencimento; aoSalvar?: () => void }) {
  const [tipo, setTipo] = useState<TipoVencimento>(tipoInicial)
  const [nome, setNome] = useState('')
  const [data, setData] = useState('')
  const envio = useEnvioSaude((d: DadosVencimento) => acoes.adicionar(d))
  async function enviar() {
    const ok = await envio.enviar({ veiculoId, tipo, nome: ehTipoDoVeiculo(tipo) && tipo === 'outro' ? nome : '', venceEm: data })
    if (ok) aoSalvar?.()
  }
  return { tipo, setTipo, nome, setNome, data, setData, enviando: envio.enviando, erro: envio.erro, enviar }
}
