import Link from 'next/link'

export type Visao = 'compra' | 'caixa'

const OPCOES: { valor: Visao; rotulo: string }[] = [
  { valor: 'compra', rotulo: 'Por compra' },
  { valor: 'caixa', rotulo: 'Pelo caixa' },
]

// Escolhe como o cartão entra no mês: no mês da compra, ou no mês em que a fatura sai da conta.
export function SeletorVisao({ mes, visao }: { mes: string; visao: Visao }) {
  return (
    <nav aria-label="Como contar o cartão" className="mt-4 flex gap-1 rounded-full bg-white/10 p-1">
      {OPCOES.map((o) => (
        <Link
          key={o.valor}
          href={`/contas?mes=${mes}${o.valor === 'caixa' ? '&visao=caixa' : ''}`}
          aria-current={o.valor === visao ? 'true' : undefined}
          className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-base ${
            o.valor === visao ? 'bg-white font-semibold text-lev-azul' : 'text-white/85'
          }`}
        >
          {o.rotulo}
        </Link>
      ))}
    </nav>
  )
}
