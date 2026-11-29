import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { ResumoCartao, type LimiteCartao } from '@/components/ResumoCartao'
import { valorDaFatura } from '@/lib/financas/cartao-fatura'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

// Num mês futuro não há fatura para conferir: só o que já foi comprado para ela e as parcelas lançadas.
export type PrevistoCartao = { reais: number; parcelas: number }

export type CartaoNaLista = {
  id: string
  nome: string
  conferencia: ConferenciaFatura | null
  limite: LimiteCartao | null
  banco?: number | null
  previsto?: PrevistoCartao | null
  // Para onde o toque leva (leva o mês escolhido na lista). Sem ele: a tela do cartão na fatura aberta.
  href?: string
}

// aberta: a fatura que está aberta hoje; passada: um mês que já fechou; futura: um mês que ainda vai chegar.
export type ModoLista = 'aberta' | 'passada' | 'futura'

export type MesDaLista = { atual: string; hoje: string; limite: string }

const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0]

// A aba Cartão: um resumo por cartão, no mês escolhido. Tocar abre a fatura, as compras e a conferência daquele cartão.
export function PainelCartoes({ cartoes, mes, modo = 'aberta' }: { cartoes: CartaoNaLista[]; mes?: MesDaLista; modo?: ModoLista }) {
  const doMes = mes ? primeiraMaiuscula(nomeDoMes(mes.atual)) : ''
  const valorDe = (c: CartaoNaLista) => (c.conferencia ? valorDaFatura(c.conferencia, c.banco ?? null).valor : 0)
  const aberto = cartoes.filter((c) => c.conferencia && c.conferencia.status !== 'paga').reduce((s, c) => s + valorDe(c), 0)
  const todas = cartoes.reduce((s, c) => s + valorDe(c), 0)
  const comprometido = cartoes.reduce((s, c) => s + (c.previsto ? c.previsto.reais + c.previsto.parcelas : 0), 0)
  const topo =
    modo === 'futura'
      ? { rotulo: `Já comprometido em ${doMes.toLowerCase()}`, valor: comprometido }
      : modo === 'passada'
        ? { rotulo: `Faturas de ${doMes.toLowerCase()}`, valor: todas }
        : { rotulo: 'Faturas em aberto', valor: aberto }

  return (
    <>
      <CabecalhoAzul
        rotulo={topo.rotulo}
        valor={formatarReais(topo.valor)}
        detalhes={[{ rotulo: 'Cartões', valor: String(cartoes.length) }]}
        mes={mes ? { atual: mes.atual, hoje: mes.hoje, rota: '/contas/cartao', limite: mes.limite } : undefined}
      />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        {cartoes.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-base text-zinc-700 shadow-sm ring-1 ring-zinc-200">Nenhum cartão conectado ainda.</p>
        ) : (
          <ul className="flex flex-col gap-5">
            {cartoes.map((c) => (
              <li key={c.id}>
                <Link href={c.href ?? `/contas/cartao/${c.id}`} aria-label={`Abrir ${c.nome}`} className="block rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
                  {c.conferencia ? (
                    <ResumoCartao nome={c.nome} conferencia={c.conferencia} limite={c.limite} banco={c.banco ?? null} />
                  ) : (
                    <ResumoPrevisto nome={c.nome} previsto={c.previsto ?? { reais: 0, parcelas: 0 }} />
                  )}
                  <span className="mt-4 flex min-h-11 items-center justify-between border-t border-zinc-100 pt-3 text-base font-semibold text-lev-azul">
                    {c.conferencia ? 'Ver fatura e compras' : 'Ver parcelas'}
                    <span aria-hidden>›</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}

function ResumoPrevisto({ nome, previsto }: { nome: string; previsto: PrevistoCartao }) {
  return (
    <>
      <h2 className="text-xl font-medium text-zinc-900">{nome}</h2>
      <p className="mt-1 text-sm text-zinc-600">Fatura que ainda não fechou: só o que já foi comprado para ela e as parcelas lançadas.</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-base">
        <div>
          <dt className="text-sm text-zinc-600">Já comprado</dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums text-zinc-900">{formatarReais(previsto.reais)}</dd>
        </div>
        <div className="text-center">
          <dt className="text-sm text-zinc-600">Parcelas</dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums text-zinc-900">{formatarReais(previsto.parcelas)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-sm text-zinc-600">Total</dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums text-lev-azul">{formatarReais(previsto.reais + previsto.parcelas)}</dd>
        </div>
      </dl>
    </>
  )
}
