import { CalendarCheck, CreditCard, Hammer, Landmark, TrendingUp } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import Link from 'next/link'
import { Bloco } from '@/components/VisaoGeral'
import { formatarReais } from '@/lib/financas/formatar'
import type { ResumoProjetosHome } from '@/lib/projetos/resumo-home'

// Os blocos do resumo da tela inicial. Cada um é uma peça que a pessoa liga, desliga e move (ver `lib/home/blocos.ts`):
//  - `FichasDoResumo`: os quadradinhos (contas, fatura, falta pagar, investimentos, falta nos projetos), na ordem pedida;
//  - `ProjetosAtivos`: a lista dos projetos ativos.
// Só apresentam o que já foi calculado. Quem não tem o dado (sem conta, sem cartão, sem projeto) não vê o card.
export type FichaId = 'saldo' | 'fatura' | 'falta-pagar' | 'investimentos' | 'falta-projetos'

type DadosDasFichas = {
  saldoContas: number | null
  fatura: number | null // fatura em aberto; null = sem cartão
  investimentos: number | null
  projetos: ResumoProjetosHome | null
  // Contas a pagar cadastradas: quanto falta pagar (neste mês e o que ficou atrasado) e quantas estão atrasadas. Sem conta cadastrada: null.
  contasAPagar?: { falta: number; atrasadas: number } | null
}

export function FichasDoResumo({ ordem, saldoContas, fatura, investimentos, projetos, contasAPagar = null }: DadosDasFichas & { ordem: readonly FichaId[] }) {
  const temProjetos = projetos !== null && projetos.projetos.length > 0
  const fichas: Record<FichaId, ReactNode> = {
    saldo: saldoContas !== null && <Bloco href="/contas" icone={<Landmark size={20} />} cor="bg-sky-100 text-sky-800" valor={formatarReais(saldoContas)} rotulo="Contas" tom={saldoContas < 0 ? 'text-lev-vermelho' : undefined} />,
    fatura: fatura !== null && <Bloco href="/contas/cartao" icone={<CreditCard size={20} />} cor="bg-violet-100 text-violet-800" valor={formatarReais(fatura)} rotulo="Fatura em aberto" />,
    'falta-pagar': contasAPagar !== null && (
      <Bloco
        href="/contas/pagar"
        icone={<CalendarCheck size={20} />}
        cor="bg-rose-100 text-rose-800"
        valor={formatarReais(contasAPagar.falta)}
        rotulo={contasAPagar.atrasadas > 0 ? `Falta pagar · ${contasAPagar.atrasadas} ${contasAPagar.atrasadas === 1 ? 'atrasada' : 'atrasadas'}` : 'Falta pagar'}
        tom={contasAPagar.atrasadas > 0 ? 'text-lev-vermelho' : undefined}
      />
    ),
    investimentos: investimentos !== null && <Bloco href="/contas/investimentos" icone={<TrendingUp size={20} />} cor="bg-emerald-100 text-emerald-800" valor={formatarReais(investimentos)} rotulo="Investimentos" />,
    'falta-projetos': temProjetos && <Bloco href="/projetos" icone={<Hammer size={20} />} cor="bg-amber-100 text-amber-800" valor={formatarReais(projetos.faltaNoMes)} rotulo="Falta nos projetos" />,
  }
  const visiveis = ordem.filter((id) => fichas[id])
  if (visiveis.length === 0) return null
  return (
    <section aria-label="Resumo das contas" className="grid grid-cols-2 gap-3">
      {visiveis.map((id) => (
        <Fragment key={id}>{fichas[id]}</Fragment>
      ))}
    </section>
  )
}

export function ProjetosAtivos({ projetos }: { projetos: ResumoProjetosHome | null }) {
  if (projetos === null || projetos.projetos.length === 0) return null
  return (
    <section aria-label="Resumo dos projetos" className="rounded-2xl bg-lev-card px-4 py-3 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-base font-semibold text-zinc-900">Projetos ativos</h2>
      <p className="text-sm text-zinc-600">
        {projetos.faltaNoMes > 0 ? `Ainda deve sair ${formatarReais(projetos.faltaNoMes)} neste mês` : 'Nada a pagar dos projetos neste mês'}
      </p>
      <ul className="mt-2 flex flex-col divide-y divide-zinc-100">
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
    )
  }
