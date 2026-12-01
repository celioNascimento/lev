import { CreditCard, Landmark, Minus, Plus } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { NomeBanco } from '@/components/NomeBanco'
import type { ResumoCaixa } from '@/lib/financas/caixa'
import { formatarAtualizacao, formatarReais } from '@/lib/financas/formatar'
import type { Cartao, ContaCorrente } from '@/services/financas-repo'

type Props = { contas: ContaCorrente[]; cartoes: Cartao[]; caixa: ResumoCaixa; mes: string; hoje: string }

const CORES = ['bg-violet-100 text-violet-800', 'bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-900', 'bg-rose-100 text-rose-800']
const GENERICAS = new Set(['conta', 'cartao', 'cartão', 'banco', 'minha', 'meu'])

// A letra do banco no círculo: a primeira letra da primeira palavra que não seja genérica ("Conta Nubank" → N).
function inicialDe(nome: string): string {
  const palavra = nome.split(/\s+/).find((p) => p && !GENERICAS.has(p.toLowerCase())) ?? nome
  return (palavra[0] ?? '?').toUpperCase()
}
// A cor vem do nome, então a mesma conta tem sempre a mesma cor.
const corDe = (nome: string) => CORES[[...nome].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length]

const bloco = 'flex min-h-20 items-center gap-3 rounded-2xl bg-lev-card px-3 py-3 text-left shadow-sm ring-1 ring-zinc-200'

export function Bloco({ icone, cor, valor, rotulo, tom = 'text-zinc-900', href }: { icone: ReactNode; cor: string; valor: string; rotulo: string; tom?: string; href?: string }) {
  const miolo = (
    <>
      <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full ${cor}`}>
        {icone}
      </span>
      <span className="min-w-0">
        <span className={`block whitespace-nowrap text-base font-semibold tabular-nums ${tom}`}>{valor}</span>
        <span className="block truncate text-sm text-zinc-600">{rotulo}</span>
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
        <section id="contas" aria-label="Contas" className="scroll-mt-4 rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <h2 className="text-xl font-medium text-zinc-900">Contas</h2>
          <ul className="mt-2 flex flex-col">
            {contas.map((c) => (
              <li key={c.id} className="flex items-center gap-1">
                <Link href={`/contas/extrato?conta=${c.id}&mes=${mes}`} aria-label={`Ver extrato de ${c.nome}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2">
                  <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full text-base font-semibold ${corDe(c.nome)}`}>
                    {inicialDe(c.nome)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-base text-zinc-900">
                    {c.nome}
                    {c.finalNumero && <span className="text-sm text-zinc-500"> final {c.finalNumero}</span>}
                  </span>
                  <span className={`whitespace-nowrap text-base font-semibold tabular-nums ${c.saldo < 0 ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(c.saldo)}</span>
                </Link>
                <NomeBanco nome={c.nome} original={c.nomeOriginal ?? c.nome} />
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-zinc-100 px-4 py-3">
            <span className="text-base font-medium text-zinc-900">Total</span>
            <span className={`text-base font-semibold tabular-nums ${saldo < 0 ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(saldo)}</span>
          </div>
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
