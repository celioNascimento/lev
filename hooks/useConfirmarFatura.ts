'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { marcadasIniciais, resumirConfirmacao, trocasDaConfirmacao, type ItemConfirmacao, type Troca } from '@/lib/financas/confirmar-fatura'
import { validarTotalFatura } from '@/lib/financas/validar'

type Resposta = { ok: true } | { ok: false; erro: string }
export type EntradaConfirmacao = { contaId: string; mes: string; total: string; fechamento: string; trocas: Troca[] }
export type AcaoConfirmar = (d: EntradaConfirmacao) => Promise<Resposta>

type Pedido = {
  contaId: string
  mes: string // mês do vencimento da fatura
  fechamento: string // AAAA-MM-DD, ponto de partida do campo de data
  somaFatura: number // o que o Levia conta hoje na fatura toda
  itens: ItemConfirmacao[]
  acao: AcaoConfirmar
}

// Estado da tela "Confirme a fatura que fechou": os tiques, o total digitado e o dia do fechamento. A soma e a
// diferença mudam a cada toque; nada é gravado até confirmar.
export function useConfirmarFatura({ contaId, mes, fechamento, somaFatura, itens, acao }: Pedido) {
  const [marcadas, setMarcadas] = useState<Set<string>>(() => marcadasIniciais(itens, mes))
  const [total, setTotal] = useState('')
  const [dia, setDia] = useState(fechamento)
  const envio = useEnvioSaude(acao)

  const digitado = validarTotalFatura(total)
  const resumo = resumirConfirmacao({ somaFatura, itens, mes, marcadas, totalApp: digitado.ok ? digitado.valor : null })

  function alternar(id: string) {
    setMarcadas((antes) => {
      const depois = new Set(antes)
      if (depois.has(id)) depois.delete(id)
      else depois.add(id)
      return depois
    })
  }

  const confirmar = () => envio.enviar({ contaId, mes, total, fechamento: dia, trocas: trocasDaConfirmacao(itens, marcadas, mes) })

  return { marcadas, alternar, total, setTotal, dia, setDia, resumo, confirmar, enviando: envio.enviando, erro: envio.erro }
}
