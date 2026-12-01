import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

// Antes da conferência: com mais de um cartão, escolher qual. Sem cartão conectado, explica.
export function PainelEscolherCartao({ cartoes }: { cartoes: { id: string; nome: string }[] }) {
  return (
    <>
      <CabecalhoModulo rotulo="Conferir fatura com o app" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        {cartoes.length === 0 ? (
          <p className="rounded-2xl bg-lev-card p-5 text-base text-zinc-700 shadow-sm ring-1 ring-zinc-200">Nenhum cartão conectado ainda. Conecte um banco em Adicionar outro banco.</p>
        ) : (
          <section aria-label="Escolha o cartão" className="rounded-2xl bg-lev-card p-2 shadow-sm ring-1 ring-zinc-200">
            <h2 className="px-3 pb-1 pt-3 text-sm font-medium text-zinc-500">Qual cartão?</h2>
            <ul className="divide-y divide-zinc-100">
              {cartoes.map((c) => (
                <li key={c.id}>
                  <Link href={`${ROTAS_CONFIG.conferirFatura}?cartao=${c.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl px-3 text-base font-medium text-zinc-900 hover:bg-zinc-50">
                    {c.nome}
                    <span aria-hidden className="text-zinc-400">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}
