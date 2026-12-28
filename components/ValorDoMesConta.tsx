'use client'

import { campo } from '@/components/camposForm'
import { ACOES_CONTAS_A_PAGAR, useValorDoMes, type AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { OcorrenciaConta } from '@/lib/financas/contas-a-pagar'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

type Props = {
  conta: Pick<OcorrenciaConta, 'contaId' | 'competencia' | 'valorEstimado' | 'valorDaConta' | 'ajustadoNoMes'>
  fechar: () => void
  acoes?: AcoesContasAPagar
}

const botaoSecundario = 'min-h-12 w-full rounded-full border border-zinc-300 px-5 text-base font-semibold text-zinc-800 disabled:opacity-60'

// "Valor deste mês": muda só o valor esperado do mês aberto (ex.: a fatura da luz chegou). Os outros meses seguem o estimado da conta.
// Só aparece para conta mensal ou anual ainda não paga neste mês (quem decide é FolhaGerirConta; o servidor confere de novo).
export function ValorDoMesConta({ conta, fechar, acoes = ACOES_CONTAS_A_PAGAR }: Props) {
  const { valor, setValor, enviando, erro, salvar, voltarAoEstimado } = useValorDoMes(acoes, conta, conta.valorEstimado, fechar)
  const mes = rotuloMes(conta.competencia).toLowerCase()
  return (
    <div className="mt-5">
      <h3 className="text-base font-medium text-zinc-900">Valor de {mes}</h3>
      <p className="mt-1 text-sm text-zinc-600">Muda só este mês. Os outros meses continuam com o estimado de {formatarReais(conta.valorDaConta)}.</p>
      <form onSubmit={(e) => { e.preventDefault(); void salvar() }} className="mt-2 flex flex-col gap-2">
        <label className="block text-base text-zinc-800">
          Valor deste mês (R$)
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={campo} />
        </label>
        <button type="submit" disabled={enviando} className="min-h-12 w-full rounded-full bg-lev-azul px-5 text-base font-semibold text-white disabled:opacity-60">
          {enviando ? 'Salvando…' : `Salvar o valor de ${mes}`}
        </button>
      </form>
      {conta.ajustadoNoMes && (
        <button type="button" disabled={enviando} onClick={() => void voltarAoEstimado()} className={`${botaoSecundario} mt-2`}>
          Voltar ao estimado ({formatarReais(conta.valorDaConta)})
        </button>
      )}
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </div>
  )
}
