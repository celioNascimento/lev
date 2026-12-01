import { useId } from 'react'
import { amostrarReais } from '@/lib/financas/amostrar-saldo'
import { caminhoSuave } from '@/lib/financas/curva'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { PontoSaldo, SerieSaldo } from '@/lib/financas/serie-saldo'

// `rotulo` diz o que a linha soma (padrão: só as contas); vai para a descrição do leitor de tela.
// `nota` é uma frase curta no meio da linha dos dias (ex.: quando os investimentos entram).
type Props = { serie: SerieSaldo; mes: string; rotulo?: string; nota?: string }

const L = 300
const A = 64
const MARGEM = 10

// A linha do saldo das contas no topo da tela do mês: curva suave até hoje (poucos pontos: começo, de 5 em 5 dias, fim e extremos),
// com o preenchimento esmaecendo para baixo e uma linha pontilhada no saldo do começo do mês; tracejada e reta até o previsto.
// Só desenha; os números já estão logo abaixo.
export function GraficoSaldo({ serie, mes, rotulo = 'Saldo das contas', nota }: Props) {
  const idDegrade = `degrade-${useId().replace(/:/g, '')}`
  const { diasNoMes, reais, previstos } = serie
  const pontos = amostrarReais(reais)
  const todos = [...pontos, ...previstos]
  if (todos.length < 2) return null

  const menor = Math.min(...todos.map((p) => p.saldo))
  const maior = Math.max(...todos.map((p) => p.saldo))
  const x = (p: PontoSaldo) => (p.dia / diasNoMes) * L
  const y = (p: PontoSaldo) => (maior === menor ? A / 2 : A - MARGEM - ((p.saldo - menor) / (maior - menor)) * (A - 2 * MARGEM))
  const reta = (ps: PontoSaldo[]) => ps.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')
  const curva = caminhoSuave(pontos.map((p) => ({ x: x(p), y: y(p) })))

  const primeiro = todos[0]
  const ultimo = todos[todos.length - 1]
  const hoje = pontos.length > 0 ? pontos[pontos.length - 1] : null
  const abrev = rotuloMes(mes).split(' de ')[0].slice(0, 3)
  const descricao = `${rotulo} em ${rotuloMes(mes)}: de ${formatarReais(primeiro.saldo)} no começo a ${formatarReais(ultimo.saldo)}${previstos.length > 0 ? ' (previsto) no fim' : ' no fim'}.`

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={descricao} className="block h-auto w-full overflow-visible text-lev-destaque">
        <defs>
          <linearGradient id={idDegrade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity={0.28} />
            <stop offset="1" stopColor="currentColor" stopOpacity={0} />
          </linearGradient>
        </defs>
        {pontos.length > 1 && <line x1={0} x2={L} y1={y(pontos[0])} y2={y(pontos[0])} strokeWidth={1} strokeDasharray="2 4" className="stroke-zinc-300" />}
        {pontos.length > 1 && <path d={`${curva} L${x(pontos[pontos.length - 1]).toFixed(1)} ${A} L${x(pontos[0]).toFixed(1)} ${A} Z`} fill={`url(#${idDegrade})`} />}
        {pontos.length > 1 && <path d={curva} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-lev-destaque" />}
        {previstos.length > 1 && <path d={reta(previstos)} fill="none" strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" className="stroke-zinc-400" />}
        {hoje && <circle cx={x(hoje)} cy={y(hoje)} r={7} className="fill-lev-ouro/25" />}
        {hoje && <circle cx={x(hoje)} cy={y(hoje)} r={3.5} className="fill-lev-ouro" />}
      </svg>
      <figcaption className="mt-1 flex items-baseline justify-between gap-2 text-sm text-zinc-500">
        <span className="shrink-0">1 {abrev}</span>
        {nota && <span className="min-w-0 text-center">{nota}</span>}
        <span className="shrink-0">{diasNoMes} {abrev}</span>
      </figcaption>
    </figure>
  )
}
