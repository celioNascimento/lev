import { CreditCard, Hammer, Landmark, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { Bloco } from '@/components/VisaoGeral'
import { formatarReais } from '@/lib/financas/formatar'
import type { ResumoProjetosHome } from '@/lib/projetos/resumo-home'

// O que aparece no topo da tela inicial: cada assunto em um card (contas, cartão, investimentos) e o resumo dos projetos ativos.
// Só apresenta o que já foi calculado. Quem não tem o dado (sem conta, sem cartão, sem projeto) não vê o card.
type Props = {
  saldoContas: number | null
  fatura: number | null // fatura em aberto; null = sem cartão
  investimentos: number | null
  projetos: ResumoProjetosHome | null
}

export function ResumoHome({ saldoContas, fatura, investimentos, projetos }: Props) {
  const temDinheiro = saldoContas !== null || fatura !== null || investimentos !== null
  const temProjetos = projetos !== null && projetos.projetos.length > 0
  if (!temDinheiro && !temProjetos) return null

  return (
    <div className="flex flex-col gap-4">
      {temDinheiro && (
        <section aria-label="Resumo das contas" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {saldoContas !== null && <Bloco href="/contas" icone={<Landmark size={20} />} cor="bg-sky-100 text-sky-800" valor={formatarReais(saldoContas)} rotulo="Contas" tom={saldoContas < 0 ? 'text-lev-vermelho' : undefined} />}
          {fatura !== null && <Bloco href="/contas/cartao" icone={<CreditCard size={20} />} cor="bg-violet-100 text-violet-800" valor={formatarReais(fatura)} rotulo="Fatura em aberto" />}
          {investimentos !== null && <Bloco href="/contas/investimentos" icone={<TrendingUp size={20} />} cor="bg-emerald-100 text-emerald-800" valor={formatarReais(investimentos)} rotulo="Investimentos" />}
        </section>
      )}

      {temProjetos && (
        <section aria-label="Resumo dos projetos" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
              <Hammer size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-zinc-900">Projetos</h2>
              <p className="text-sm text-zinc-600">
                {projetos.faltaNoMes > 0 ? `Ainda deve sair ${formatarReais(projetos.faltaNoMes)} neste mês` : 'Nada a pagar dos projetos neste mês'}
              </p>
            </div>
          </div>
          <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
            {projetos.projetos.map((p) => {
              const pct = p.previsto > 0 ? Math.min(100, Math.round((p.gasto / p.previsto) * 100)) : 0
              const passou = p.falta < 0
              return (
                <li key={p.id} className="py-1 first:pt-0 last:pb-0">
                  <Link href={`/projetos/${p.id}`} aria-label={`Abrir o projeto ${p.nome}`} className="block rounded-xl py-2">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-base text-zinc-900">{p.nome}</span>
                      <span className={`whitespace-nowrap text-base font-semibold tabular-nums ${passou ? 'text-lev-vermelho' : 'text-zinc-900'}`}>
                        {passou ? `Passou ${formatarReais(-p.falta)}` : `Falta ${formatarReais(p.falta)}`}
                      </span>
                    </span>
                    <span className="mt-1.5 block h-1.5 rounded-full bg-zinc-100">
                      <span className={`block h-1.5 rounded-full ${passou ? 'bg-lev-vermelho' : 'bg-lev-destaque'}`} style={{ width: `${p.gasto > 0 ? Math.max(3, pct) : 0}%` }} />
                    </span>
                    <span className="mt-1 block text-sm text-zinc-600">
                      {p.previsto > 0 ? `Gasto ${formatarReais(p.gasto)} de ${formatarReais(p.previsto)} previstos` : 'Sem orçamento previsto ainda'}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
