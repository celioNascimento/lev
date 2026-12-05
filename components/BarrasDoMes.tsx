// As duas barras de uma categoria, na MESMA escala: a de cima é este mês (colorida), a de baixo o mês passado (cinza). Cheia só quando o
// valor chega ao maior de todo o card (este mês ou o passado), então "R$ 15 contra R$ 777" aparece como uma barra curta.
// Sem `anterior`, mostra só a barra deste mês.

type Props = { total: number; anterior?: number | null; escala: number; cor: 'destaque' | 'verde'; apagada?: boolean }

const largura = (valor: number, escala: number) => `${Math.max(2, Math.min(100, (valor / Math.max(1, escala)) * 100))}%`

export function BarrasDoMes({ total, anterior = null, escala, cor, apagada = false }: Props) {
  return (
    <span aria-hidden className="mt-1.5 flex flex-col gap-1">
      <span className="block h-1.5 rounded-full bg-zinc-100">
        <span className={`block h-1.5 rounded-full ${apagada ? 'bg-zinc-300' : cor === 'verde' ? 'bg-lev-verde' : 'bg-lev-destaque'}`} style={{ width: largura(total, escala) }} />
      </span>
      {anterior !== null && anterior > 0 && (
        <span className="block h-1 rounded-full bg-zinc-100">
          <span className="block h-1 rounded-full bg-zinc-400" style={{ width: largura(anterior, escala) }} />
        </span>
      )}
    </span>
  )
}

// Legenda do card: explica as duas barras uma vez só.
export function LegendaDasBarras({ cor }: { cor: 'destaque' | 'verde' }) {
  return (
    <p className="mt-2 flex items-center gap-4 text-sm text-zinc-600">
      <span className="flex items-center gap-1.5">
        <span aria-hidden className={`inline-block h-1.5 w-4 rounded-full ${cor === 'verde' ? 'bg-lev-verde' : 'bg-lev-destaque'}`} /> Este mês
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="inline-block h-1 w-4 rounded-full bg-zinc-400" /> Mês passado
      </span>
    </p>
  )
}
