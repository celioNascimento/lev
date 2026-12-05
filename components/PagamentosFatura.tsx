'use client'

import { useState } from 'react'
import { escolherMesFaturaAcao } from '@/app/contas/acoes'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'
import { opcoesDoMes, type PagamentoFatura } from '@/lib/financas/caixa'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcaoMesFatura = (d: { transacaoId: string; mes: string; cartaoId?: string }) => Promise<Resposta>
export type CartaoOpcao = { id: string; nome: string }

const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0]
const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

function Linha({ p, acao, cartoes }: { p: PagamentoFatura; acao: AcaoMesFatura; cartoes: CartaoOpcao[] }) {
  const a = useAcaoRapida()
  const varios = cartoes.length > 1
  const [cartao, setCartao] = useState<string | null>(p.cartaoId)
  const [primeiro, segundo] = opcoesDoMes(p)
  const escolher = (mes: string) => void a.executar(() => acao({ transacaoId: p.id, mes, ...(cartao ? { cartaoId: cartao } : {}) }))
  const escolherCartao = (id: string) => {
    setCartao(id)
    if (p.confirmado) void a.executar(() => acao({ transacaoId: p.id, mes: p.mesFatura, cartaoId: id }))
  }
  const botao = 'min-h-12 flex-1 rounded-full px-4 py-2 text-base font-semibold ring-1 disabled:opacity-60'

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-base text-zinc-900">Pago em {dataCurta(p.dia)}</span>
        <span className="text-base font-semibold text-zinc-900">{formatarReais(p.valor)}</span>
      </div>
      {varios && (
        <div className="mt-2">
          <p className="text-base text-zinc-800">De qual cartão?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {cartoes.map((c) => (
              <button key={c.id} type="button" disabled={a.enviando} aria-pressed={cartao === c.id} onClick={() => escolherCartao(c.id)} className={`min-h-12 rounded-full px-4 py-2 text-base font-semibold ring-1 disabled:opacity-60 ${cartao === c.id ? 'bg-lev-azul text-white ring-lev-azul' : 'text-lev-destaque ring-lev-azul'}`}>
                {c.nome}
              </button>
            ))}
          </div>
        </div>
      )}
      {p.confirmado ? (
        <p className="mt-1 text-sm text-zinc-600">
          Conta de {nomeDoMes(p.mesFatura)}.{' '}
          <button type="button" disabled={a.enviando} onClick={() => escolher(p.mesFatura === primeiro ? segundo : primeiro)} className="min-h-9 text-lev-destaque underline decoration-lev-azul/30 underline-offset-4">
            Mudar para {nomeDoMes(p.mesFatura === primeiro ? segundo : primeiro)}
          </button>
        </p>
      ) : (
        <>
          <p className="mt-1 text-base text-zinc-800">Conta paga em {nomeDoMes(primeiro)} ou {nomeDoMes(segundo)}?</p>
          <div className="mt-2 flex gap-2">
            {[primeiro, segundo].map((m) => (
              <button
                key={m}
                type="button"
                disabled={a.enviando || (varios && !cartao)}
                aria-pressed={p.mesFatura === m}
                onClick={() => escolher(m)}
                className={`${botao} ${p.mesFatura === m ? 'bg-lev-azul text-white ring-lev-azul' : 'text-lev-destaque ring-lev-azul'}`}
              >
                {nomeDoMes(m)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-sm text-zinc-600">Por enquanto o Levia conta em {nomeDoMes(p.mesSugerido)}, pelo vencimento.</p>
        </>
      )}
      {a.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{a.erro}</p>}
    </li>
  )
}

// Faturas pagas que contam neste mês, ou foram pagas nele. A pessoa diz de que mês é cada uma.
export function PagamentosFatura({ pagamentos, acao = escolherMesFaturaAcao, cartoes = [] }: { pagamentos: PagamentoFatura[]; acao?: AcaoMesFatura; cartoes?: CartaoOpcao[] }) {
  if (pagamentos.length === 0) return null
  return (
    <section aria-label="Faturas pagas" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Faturas pagas</h2>
      <ul className="mt-3 divide-y divide-zinc-100">
        {pagamentos.map((p) => <Linha key={p.id} p={p} acao={acao} cartoes={cartoes} />)}
      </ul>
    </section>
  )
}
