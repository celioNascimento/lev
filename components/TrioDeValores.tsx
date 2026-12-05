// Três números lado a lado: os das pontas menores, o do meio em destaque.
// É o padrão do Levia para "saldo anterior · atual · previsto", "limite · usado · disponível" etc.
// Com dois valores, ficam iguais e sem destaque.
export type ValorDoTrio = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' | 'destaque' }

const tons = { bom: 'text-lev-verde', ruim: 'text-lev-vermelho', destaque: 'text-lev-destaque' } as const

export function TrioDeValores({ valores, rotulo, className = '' }: { valores: ValorDoTrio[]; rotulo?: string; className?: string }) {
  const trio = valores.length > 2
  return (
    <dl aria-label={rotulo} className={`grid gap-2 ${trio ? 'grid-cols-[auto_1fr_auto]' : 'grid-cols-2'} ${className}`}>
      {valores.map((v, i) => (
        <div key={v.rotulo} className={i === 0 ? 'text-left' : i === valores.length - 1 ? 'text-right' : 'text-center'}>
          <dt className="text-sm text-zinc-600">{v.rotulo}</dt>
          <dd className={`whitespace-nowrap tabular-nums ${tamanho(trio, i, v.valor)} ${v.tom ? tons[v.tom] : ''}`}>{v.valor}</dd>
        </div>
      ))}
    </dl>
  )
}

// O do meio encolhe um pouco quando o valor é muito grande, para não estourar a tela de 360px.
function tamanho(trio: boolean, i: number, valor: string) {
  if (!trio) return 'text-base font-semibold'
  if (i === 1) return `${valor.length > 12 ? 'text-lg' : 'text-xl'} font-semibold`
  return 'text-sm font-medium'
}
