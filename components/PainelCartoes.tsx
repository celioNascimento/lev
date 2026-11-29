import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { ResumoCartao, type LimiteCartao } from '@/components/ResumoCartao'
import { valorDaFatura } from '@/lib/financas/cartao-fatura'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'

export type CartaoNaLista = { id: string; nome: string; conferencia: ConferenciaFatura; limite: LimiteCartao | null; banco?: number | null }

// A aba Cartão: um resumo por cartão. Tocar abre a fatura, as compras e a conferência daquele cartão.
export function PainelCartoes({ cartoes }: { cartoes: CartaoNaLista[] }) {
  const aberto = cartoes.filter((c) => c.conferencia.status !== 'paga').reduce((s, c) => s + valorDaFatura(c.conferencia, c.banco ?? null).valor, 0)
  return (
    <>
      <CabecalhoAzul rotulo="Faturas em aberto" valor={formatarReais(aberto)} detalhes={[{ rotulo: 'Cartões', valor: String(cartoes.length) }]} />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        {cartoes.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-base text-zinc-700 shadow-sm ring-1 ring-zinc-200">Nenhum cartão conectado ainda.</p>
        ) : (
          <ul className="flex flex-col gap-5">
            {cartoes.map((c) => (
              <li key={c.id}>
                <Link href={`/contas/cartao/${c.id}`} aria-label={`Abrir ${c.nome}`} className="block rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
                  <ResumoCartao nome={c.nome} conferencia={c.conferencia} limite={c.limite} banco={c.banco ?? null} />
                  <span className="mt-4 flex min-h-11 items-center justify-between border-t border-zinc-100 pt-3 text-base font-semibold text-lev-azul">
                    Ver fatura e compras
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
