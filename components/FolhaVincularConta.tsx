'use client'

import { useState } from 'react'
import { Folha } from '@/components/Folha'
import { ACOES_CONTAS_A_PAGAR, useVincularConta, type AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { Candidata } from '@/lib/financas/contas-a-pagar-extrato'
import type { OcorrenciaConta } from '@/lib/financas/contas-a-pagar'
import { diaMes } from '@/lib/financas/fatura'
import { formatarReais } from '@/lib/financas/formatar'

type Props = { conta: OcorrenciaConta; candidatas: Candidata[]; fechar: () => void; acoes?: AcoesContasAPagar }

const RECOMENDADA = { exata: 'Mesma categoria', grupo: 'Mesmo grupo' } as const

// Escolher à mão a saída do extrato que é desta conta. Da mesma categoria primeiro; as outras vêm logo abaixo.
// Escolher só marca a linha: nada muda até o toque em "Vincular".
export function FolhaVincularConta({ conta, candidatas, fechar, acoes = ACOES_CONTAS_A_PAGAR }: Props) {
  const { enviando, erro, vincular } = useVincularConta(acoes, fechar)
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const jaPaga = conta.pagamento !== null

  return (
    <Folha titulo={jaPaga ? 'Vincular ao extrato' : 'Vincular a um lançamento'} fechar={fechar}>
      <p className="mt-2 text-base text-zinc-700">
        {jaPaga
          ? 'O valor e o dia desta conta passam a ser os do lançamento que você escolher.'
          : 'A conta será marcada como paga pelo banco, com o valor e o dia do lançamento que você escolher.'}
      </p>
      {candidatas.length === 0 ? (
        <p className="mt-4 rounded-xl bg-zinc-50 px-3 py-3 text-base text-zinc-700">Não encontrei saídas recentes no extrato para escolher.</p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-100 rounded-2xl ring-1 ring-zinc-200" aria-label="Saídas do extrato">
          {candidatas.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={escolhida === c.id}
                onClick={() => setEscolhida(c.id)}
                className={`flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left ${escolhida === c.id ? 'bg-lev-azul/10' : ''}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
                  <span className="block text-sm text-zinc-600">
                    {diaMes(c.dia)}
                    {c.categoria && <span className="font-medium text-lev-verde"> · {RECOMENDADA[c.categoria]}</span>}
                  </span>
                </span>
                <span className="shrink-0 text-base tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled={enviando || escolhida === null}
        onClick={() => escolhida && void vincular(conta.contaId, conta.competencia, escolhida)}
        className="mt-4 min-h-12 w-full rounded-full bg-lev-azul px-5 text-base font-semibold text-white disabled:opacity-60"
      >
        {enviando ? 'Vinculando…' : 'Vincular'}
      </button>
      {erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </Folha>
  )
}
