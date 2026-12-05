import { useId } from 'react'
import { caminhoSuave } from '@/lib/financas/curva'
import { eixoDoMes, formatarTick, ticksDoEixo } from '@/lib/financas/eixo-saldo'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { PontoSaldo, SerieSaldo } from '@/lib/financas/serie-saldo'

// `rotulo` diz o que a linha soma (padrão: só as contas); vai para a descrição do leitor de tela.
// `nota` é uma frase curta abaixo do gráfico (ex.: quando os investimentos entram).
type Props = { serie: SerieSaldo; mes: string; rotulo?: string; nota?: string }

const L = 340
const A = 132
const ESQ = 46 // espaço dos valores do eixo lateral
const DIR = 10
const TOPO = 16
const BASE = 104 // fundo da área do gráfico; abaixo ficam as datas
const FOLGA = 8 // recuo das pontas, para as bolinhas não encostarem no eixo
// A escala nunca fica menor que esta fração do saldo: sem isso, R$ 6,80 de variação em R$ 4.900 ocupa o gráfico inteiro e parece uma queda enorme.
const PISO_DA_ESCALA = 0.05

// O saldo das contas no topo da tela do mês, como no app de referência: valores no eixo lateral, datas (dd/mm) embaixo, bolinhas e uma curva
// suave com o preenchimento esmaecendo para baixo. Mês em andamento: os últimos 7 dias, uma bolinha por movimentação. Mês fechado: o mês todo, com o
// saldo do começo e do fim marcados. Mês futuro: uma linha tracejada do saldo inicial ao previsto. Só desenha; os números já estão no topo.
export function GraficoSaldo({ serie, mes, rotulo = 'Saldo das contas', nota }: Props) {
  const idDegrade = `degrade-${useId().replace(/:/g, '')}`
  const { diasNoMes, reais, previstos } = serie
  const marcar = serie.marcar ?? 'extremos'
  const eixo = serie.eixo ?? eixoDoMes(mes, diasNoMes)
  const pontos = reais // um ponto por movimentação: a curva passa por todos os saldos intermediários
  const todos = [...pontos, ...previstos]
  if (todos.length < 2) return null

  const minimo = Math.min(...todos.map((p) => p.saldo))
  const maximo = Math.max(...todos.map((p) => p.saldo))
  // Variação pequena perto do saldo: abre a escala igualmente para cima e para baixo, e a linha fica quase reta (o que ela realmente é).
  const piso = Math.max(...todos.map((p) => Math.abs(p.saldo))) * PISO_DA_ESCALA
  const folgaDaEscala = maximo - minimo < piso ? (piso - (maximo - minimo)) / 2 : 0
  const menor = minimo - folgaDaEscala
  const maior = maximo + folgaDaEscala
  const ticks = ticksDoEixo(menor, maior)
  const xMin = ESQ + FOLGA
  const xMax = L - DIR - FOLGA
  const x = (dia: number) => xMin + (dia / diasNoMes) * (xMax - xMin)
  const y = (saldo: number) => (maior === menor ? (TOPO + BASE) / 2 : BASE - ((saldo - menor) / (maior - menor)) * (BASE - TOPO))
  const reta = (ps: PontoSaldo[]) => ps.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.dia).toFixed(1)} ${y(p.saldo).toFixed(1)}`).join(' ')
  const curva = caminhoSuave(pontos.map((p) => ({ x: x(p.dia), y: y(p.saldo) })))

  const primeiro = todos[0]
  const ultimo = todos[todos.length - 1]
  const hoje = marcar === 'todos' ? pontos[pontos.length - 1] : null
  const textoDe = (dia: number) => eixo.find((e) => e.x === dia)?.texto
  const descricao =
    marcar === 'todos'
      ? `${rotulo} nos últimos 7 dias: de ${formatarReais(primeiro.saldo)} em ${textoDe(primeiro.dia) ?? 'o primeiro dia'} a ${formatarReais(ultimo.saldo)} em ${textoDe(ultimo.dia) ?? 'hoje'}.`
      : `${rotulo} em ${rotuloMes(mes)}: de ${formatarReais(primeiro.saldo)} no começo a ${formatarReais(ultimo.saldo)}${previstos.length > 0 ? ' (previsto) no fim' : ' no fim'}.`

  // Bolinhas: uma por movimentação nos últimos 7 dias; no mês inteiro, só o começo e o fim (com o valor ao lado).
  const bolinhas = marcar === 'todos' ? pontos : [todos[0], todos[todos.length - 1]]
  const comValor = marcar === 'extremos' ? bolinhas : []
  const amplitude = maior - menor

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={descricao} className="mx-auto block h-auto w-full max-w-lg overflow-visible text-lev-destaque">
        <defs>
          <linearGradient id={idDegrade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity={0.28} />
            <stop offset="1" stopColor="currentColor" stopOpacity={0} />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={ESQ} x2={L - DIR} y1={y(t)} y2={y(t)} strokeWidth={1} strokeDasharray="2 4" className="stroke-zinc-300" />
            <text x={ESQ - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={10.5} className="fill-zinc-500">
              {formatarTick(t, amplitude)}
            </text>
          </g>
        ))}
        {pontos.length > 1 && <path d={`${curva} L${x(pontos[pontos.length - 1].dia).toFixed(1)} ${BASE} L${x(pontos[0].dia).toFixed(1)} ${BASE} Z`} fill={`url(#${idDegrade})`} />}
        {pontos.length > 1 && <path d={curva} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-lev-destaque" />}
        {previstos.length > 1 && <path d={reta(previstos)} fill="none" strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" className="stroke-zinc-400" />}
        {hoje && <circle cx={x(hoje.dia)} cy={y(hoje.saldo)} r={8} className="fill-lev-ouro/25" />}
        {bolinhas.map((p) => (
          <circle key={p.dia} cx={x(p.dia)} cy={y(p.saldo)} r={hoje && p === hoje ? 4 : 3.5} className={hoje && p === hoje ? 'fill-lev-ouro' : 'fill-lev-destaque'} />
        ))}
        {comValor.map((p, i) => {
          const noTopo = y(p.saldo) < TOPO + 8
          return (
            <text key={`v${p.dia}`} x={x(p.dia)} y={y(p.saldo) + (noTopo ? 16 : -9)} textAnchor={i === 0 ? 'start' : 'end'} fontSize={10.5} fontWeight={600} className="fill-zinc-700">
              {formatarReais(p.saldo)}
            </text>
          )
        })}
        {eixo.map((e, i) => (
          <text key={e.x} x={x(e.x)} y={A - 8} textAnchor={i === 0 && marcar === 'extremos' ? 'start' : i === eixo.length - 1 && marcar === 'extremos' ? 'end' : 'middle'} fontSize={10.5} className="fill-zinc-500">
            {e.texto}
          </text>
        ))}
      </svg>
      {nota && <figcaption className="mt-1 text-center text-sm text-zinc-500">{nota}</figcaption>}
    </figure>
  )
}
