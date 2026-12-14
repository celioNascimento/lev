import { CreditCard, Landmark, Minus, Plus } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ListaContas } from '@/components/ListaContas'
import type { ResumoCaixa } from '@/lib/financas/caixa'
import { formatarAtualizacao, formatarReais } from '@/lib/financas/formatar'
import type { Cartao, ContaCorrente } from '@/services/financas-repo'

type Props = { contas: ContaCorrente[]; cartoes: Cartao[]; caixa: ResumoCaixa; mes: string; hoje: string }

// Ficha compacta (14/12), como nos apps de finanças que o Célio mostrou: ícone redondo à esquerda e, ao lado, o valor em cima e o rótulo embaixo.
// Dois por linha no celular: com p-3, ícone de 36 px e valor em text-base, "R$ 43.432,49" cabe; o rótulo quebra em duas linhas se precisar (nunca vira "...").
const bloco = 'flex min-h-16 items-center gap-2.5 rounded-2xl bg-lev-card p-3 text-left shadow-sm ring-1 ring-zinc-200'

export function Bloco({ icone, cor, valor, rotulo, tom = 'text-zinc-900', href }: { icone: ReactNode; cor: string; valor: string; rotulo: string; tom?: string; href?: string }) {
  const miolo = (
    <>
      <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full ${cor}`}>
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block whitespace-nowrap text-base font-semibold tabular-nums tracking-tight ${tom}`}>{valor}</span>
        <span className="block text-sm leading-snug text-zinc-600">{rotulo}</span>
      </span>
    </>
  )
  return href ? (
    <Link href={href} className={bloco}>
      {miolo}
    </Link>
  ) : (
    <div className={bloco}>{miolo}</div>
  )
}

// Visão geral do mês: o card "Contas" (cada conta e o total) e quatro blocos com ícone (contas, cartões de crédito, receitas e despesas).
export function VisaoGeral({ contas, cartoes, caixa, mes, hoje }: Props) {
  const saldo = contas.reduce((s, c) => s + c.saldo, 0)
  const atualizadaEm = contas.filter((c) => !c.manual).map((c) => c.atualizadaEm).sort().at(-1)

  if (contas.length === 0 && cartoes.length === 0) return null

  return (
    <section aria-label="Visão geral" className="flex flex-col gap-4">
      {contas.length > 0 && (
        <section id="contas" aria-label="Contas" className="scroll-mt-4 rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
          <h2 className="text-xl font-medium text-zinc-900">Contas</h2>
          <ListaContas contas={contas} mes={mes} total={saldo} />
          {atualizadaEm && <p className="mt-2 text-sm text-zinc-600">Saldo atualizado {formatarAtualizacao(atualizadaEm, hoje)}. O banco envia uma vez por dia.</p>}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        {contas.length > 0 && <Bloco href="#contas" icone={<Landmark size={20} />} cor="bg-sky-100 text-sky-800" valor={formatarReais(saldo)} rotulo="Contas" tom={saldo < 0 ? 'text-lev-vermelho' : undefined} />}
        {cartoes.length > 0 && <Bloco href="/contas/cartao" icone={<CreditCard size={20} />} cor="bg-violet-100 text-violet-800" valor={formatarReais(caixa.fatura)} rotulo="Cartões de crédito" />}
        <Bloco icone={<Plus size={20} />} cor="bg-emerald-100 text-emerald-800" valor={formatarReais(caixa.entrou)} rotulo="Receitas" tom="text-lev-verde" />
        <Bloco icone={<Minus size={20} />} cor="bg-rose-100 text-rose-800" valor={formatarReais(caixa.saiu)} rotulo="Despesas" />
      </div>
    </section>
  )
}
