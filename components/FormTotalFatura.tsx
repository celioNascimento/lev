'use client'

import { useState } from 'react'
import { apagarFaturaMesAcao, salvarFaturaMesAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { formatarReais } from '@/lib/financas/formatar'

type Resposta = { ok: true } | { ok: false; erro: string }
type Entrada = { contaId: string; mes: string; total: string; fechamento: string; vencimento: string }
export type AcoesFatura = {
  salvar: (d: Entrada) => Promise<Resposta>
  apagar: (d: { contaId: string; mes: string }) => Promise<Resposta>
}
type Props = {
  contaId: string
  mes: string
  atual: { total: number; fechamento: string | null; vencimento: string | null } | null
  // Valor que o Pluggy informa para a fatura em aberto; serve de ponto de partida, nunca é gravado sozinho.
  sugestaoPluggy: number | null
  acoes?: AcoesFatura
}

const ACOES_REAIS: AcoesFatura = { salvar: salvarFaturaMesAcao, apagar: apagarFaturaMesAcao }
const paraTexto = (n: number) => n.toFixed(2).replace('.', ',')

// O total que o app do cartão mostra para a fatura deste mês. É o número que manda.
export function FormTotalFatura({ contaId, mes, atual, sugestaoPluggy, acoes = ACOES_REAIS }: Props) {
  const [total, setTotal] = useState(atual ? paraTexto(atual.total) : '')
  const [fechamento, setFechamento] = useState(atual?.fechamento ?? '')
  const [vencimento, setVencimento] = useState(atual?.vencimento ?? '')
  const salvar = useEnvioSaude(acoes.salvar)
  const apagar = useEnvioSaude(acoes.apagar)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void salvar.enviar({ contaId, mes, total, fechamento, vencimento })
      }}
    >
      <label className="block text-base text-zinc-800">
        Total da fatura no app do cartão
        <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="Ex.: 3.402,86" className={campo} />
      </label>
      {sugestaoPluggy !== null && sugestaoPluggy > 0 && (
        <p className="mt-1 text-sm text-zinc-600">
          O Pluggy informa {formatarReais(sugestaoPluggy)}.{' '}
          <button type="button" onClick={() => setTotal(paraTexto(sugestaoPluggy))} className="min-h-9 text-lev-destaque underline decoration-lev-azul/30 underline-offset-4">
            Usar este valor
          </button>
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Fecha em
          <input type="date" value={fechamento} onChange={(e) => setFechamento(e.target.value)} className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Vence em
          <input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} className={campo} />
        </label>
      </div>
      <p className="mt-1 text-sm text-zinc-600">As datas são opcionais. Sem elas, o Levia usa as de Configurações.</p>
      <Mensagem erro={salvar.erro ?? apagar.erro} salvou={salvar.salvou} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={salvar.enviando} className={botao}>{salvar.enviando ? 'Salvando…' : 'Salvar total'}</button>
        {atual && (
          <button type="button" disabled={apagar.enviando} onClick={() => void apagar.enviar({ contaId, mes })} className="min-h-12 rounded-full px-4 text-base text-zinc-700 disabled:opacity-60">
            Apagar total
          </button>
        )}
      </div>
    </form>
  )
}
