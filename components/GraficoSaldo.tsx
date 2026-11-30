import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { PontoSaldo, SerieSaldo } from '@/lib/financas/serie-saldo'

type Props = { serie: SerieSaldo; mes: string }

const L = 300
const A = 64
const MARGEM = 8

// A linha do saldo das contas no topo da tela do mês: cheia até hoje, tracejada até o previsto. Só desenha; os números já estão logo abaixo.
export function GraficoSaldo({ serie, mes }: Props) {
  const { diasNoMes, reais, previstos } = serie
  const todos = [...reais, ...previstos]
  if (todos.length < 2) return null

  const menor = Math.min(...todos.map((p) => p.saldo))
  const maior = Math.max(...todos.map((p) => p.saldo))
  const x = (p: PontoSaldo) => (p.dia / diasNoMes) * L
  const y = (p: PontoSaldo) => (maior === menor ? A / 2 : A - MARGEM - ((p.saldo - menor) / (maior - menor)) * (A - 2 * MARGEM))
  const caminho = (pontos: PontoSaldo[]) => pontos.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')

  const primeiro = todos[0]
  const ultimo = todos[todos.length - 1]
  const hoje = reais.length > 0 ? reais[reais.length - 1] : null
  const abrev = rotuloMes(mes).split(' de ')[0].slice(0, 3)
  const descricao = `Saldo das contas em ${rotuloMes(mes)}: de ${formatarReais(primeiro.saldo)} no começo a ${formatarReais(ultimo.saldo)}${previstos.length > 0 ? ' (previsto) no fim' : ' no fim'}.`

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={descricao} className="block h-auto w-full overflow-visible">
        {reais.length > 1 && <path d={`${caminho(reais)} L${x(reais[reais.length - 1]).toFixed(1)} ${A} L${x(reais[0]).toFixed(1)} ${A} Z`} className="fill-white/10" />}
        {reais.length > 1 && <path d={caminho(reais)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-white" />}
        {previstos.length > 1 && <path d={caminho(previstos)} fill="none" strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" className="stroke-white/70" />}
        {hoje && <circle cx={x(hoje)} cy={y(hoje)} r={3.5} className="fill-lev-ouro" />}
      </svg>
      <figcaption className="mt-1 flex justify-between text-sm text-white/60">
        <span>1 {abrev}</span>
        <span>{diasNoMes} {abrev}</span>
      </figcaption>
    </figure>
  )
}
