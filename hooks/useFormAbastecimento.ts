'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { Abastecimento } from '@/lib/veiculos/km'

type Resposta = { ok: true } | { ok: false; erro: string }

export type DadosFormAbastecimento = { data: string; quantidade: string; km: string; tanqueCheio: boolean }
export type AcoesAbastecimento = {
  registrar: (d: DadosFormAbastecimento & { veiculoId: string }) => Promise<Resposta>
  atualizar: (d: DadosFormAbastecimento & { veiculoId: string; id: string }) => Promise<Resposta>
}

// Reais para o campo: 38.5 -> "38,5".
const paraCampo = (n: number) => String(n).replace('.', ',')

// Estado do formulário de abastecimento (novo ou edição de um registro). Sem `abastecimento`, registra e limpa litros e km
// (a data e o "encheu o tanque" ficam, porque o próximo costuma ser parecido); com ele, atualiza.
export function useFormAbastecimento({ veiculoId, hoje, abastecimento, acoes, aoSalvar }: { veiculoId: string; hoje: string; abastecimento?: Abastecimento; acoes: AcoesAbastecimento; aoSalvar?: () => void }) {
  const [data, setData] = useState(abastecimento?.data ?? hoje)
  const [quantidade, setQuantidade] = useState(abastecimento ? paraCampo(abastecimento.quantidade) : '')
  const [km, setKm] = useState(abastecimento ? String(abastecimento.km) : '')
  const [tanqueCheio, setTanqueCheio] = useState(abastecimento?.tanqueCheio ?? true)

  const envio = useEnvioSaude(async (d: DadosFormAbastecimento) => (abastecimento ? acoes.atualizar({ ...d, veiculoId, id: abastecimento.id }) : acoes.registrar({ ...d, veiculoId })))

  async function enviar() {
    const ok = await envio.enviar({ data, quantidade, km, tanqueCheio })
    if (!ok) return
    if (!abastecimento) { setQuantidade(''); setKm('') }
    aoSalvar?.()
  }

  return { data, setData, quantidade, setQuantidade, km, setKm, tanqueCheio, setTanqueCheio, enviando: envio.enviando, erro: envio.erro, salvou: envio.salvou, enviar }
}
