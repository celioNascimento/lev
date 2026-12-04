'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }

export type PagamentoServico = { forma: 'dinheiro'; valor: string } | { forma: 'banco'; transacaoId: string }
export type DadosFormServico = { veiculoId: string; data: string; km: string; planoIds: string[]; avulso: string; pagamento?: PagamentoServico }
export type AcoesServico = { registrar: (d: DadosFormServico) => Promise<Resposta> }
export type FormaPagamentoServico = 'nenhum' | 'dinheiro' | 'banco'

// Estado do formulário "Registrar serviço": itens feitos (da lista) + um avulso, data, km e como pagou. Limpa tudo ao salvar.
export function useFormServico({ veiculoId, hoje, acoes, aoSalvar }: { veiculoId: string; hoje: string; acoes: AcoesServico; aoSalvar?: () => void }) {
  const [data, setData] = useState(hoje)
  const [km, setKm] = useState('')
  const [planoIds, setPlanoIds] = useState<string[]>([])
  const [avulso, setAvulso] = useState('')
  const [forma, setForma] = useState<FormaPagamentoServico>('nenhum')
  const [valor, setValor] = useState('')
  const [transacaoId, setTransacaoId] = useState('')
  const envio = useEnvioSaude((d: DadosFormServico) => acoes.registrar(d))

  const alternarItem = (id: string) => setPlanoIds((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]))

  async function enviar() {
    const pagamento: PagamentoServico | undefined = forma === 'dinheiro' ? { forma, valor } : forma === 'banco' ? { forma, transacaoId } : undefined
    const ok = await envio.enviar({ veiculoId, data, km, planoIds, avulso, ...(pagamento ? { pagamento } : {}) })
    if (!ok) return
    setKm(''); setPlanoIds([]); setAvulso(''); setForma('nenhum'); setValor(''); setTransacaoId('')
    aoSalvar?.()
  }
  return { data, setData, km, setKm, planoIds, alternarItem, avulso, setAvulso, forma, setForma, valor, setValor, transacaoId, setTransacaoId, enviando: envio.enviando, erro: envio.erro, enviar }
}
