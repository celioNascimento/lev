import Link from 'next/link'
import { IconeCategoria } from '@/components/IconeCategoria'
import { corDoGrupo } from '@/lib/financas/icone-categoria'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { BlocoDoMes, MesDoGrafico } from '@/lib/home/mes-bloco'

// O bloco "Como está o mês" da tela inicial (opcional, a pessoa liga em Personalizar). Só desenha o que já foi calculado
// (`lib/home/mes-bloco.ts`). O cartão segue o tema e tem o mesmo desenho dos outros cards da Home (14/12: o marinho fixo destoava no tema claro).

const nomeDoMes = (mes: string) => rotuloMes(mes).split(' de ')[0].toLowerCase()
const siglaDoMes = (mes: string) => nomeDoMes(mes).slice(0, 3)

const ALTURA = 40
const LARGURA = 300

// Barras do "sobrou" de cada mês: as positivas sobem da linha, as negativas descem. O mês atual é dourado, o mês negativo é vermelho e os outros são cinza.
function GraficoSobrou({ meses }: { meses: MesDoGrafico[] }) {
  const maiorPositivo = Math.max(0, ...meses.map((m) => m.sobrou))
  const maiorNegativo = Math.max(0, ...meses.map((m) => -m.sobrou))
  const faixa = maiorPositivo + maiorNegativo || 1
  const linha = (maiorPositivo / faixa) * ALTURA
  const passo = LARGURA / meses.length
  const largura = Math.min(34, passo - 14)
  const descricao = meses.map((m) => `${nomeDoMes(m.mes)}: ${m.sobrou < 0 ? 'faltou ' : 'sobrou '}${formatarReais(Math.abs(m.sobrou))}`).join('; ')
  return (
    <div className="mt-3">
      <svg role="img" aria-label={`Sobrou nos últimos meses. ${descricao}`} viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="block h-10 w-full" preserveAspectRatio="none">
        {meses.map((m, i) => {
          const altura = Math.max(3, (Math.abs(m.sobrou) / faixa) * ALTURA)
          const x = i * passo + (passo - largura) / 2
          const y = m.sobrou >= 0 ? linha - altura : linha
          const atual = i === meses.length - 1
          return <rect key={m.mes} data-mes={m.mes} x={x} y={y} width={largura} height={altura} rx={5} className={m.sobrou < 0 ? 'fill-lev-vermelho' : atual ? 'fill-lev-ouro' : 'fill-zinc-300'} />
        })}
      </svg>
      <div aria-hidden className="mt-1 flex">
        {meses.map((m) => (
          <span key={m.mes} className="flex-1 text-center text-xs text-zinc-600">
            {siglaDoMes(m.mes)}
          </span>
        ))}
      </div>
    </div>
  )
}

export function ComoEstaOMes({ dados }: { dados: BlocoDoMes }) {
  const nome = nomeDoMes(dados.mes)
  const faltou = dados.sobrou < 0
  const resto = Math.max(0, 100 - dados.grupos.reduce((s, g) => s + g.pct, 0))
  return (
    <section aria-label={`Como está ${nome}`} className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
      <p className="text-sm text-zinc-600">
        Como está {nome} · {faltou ? 'faltou' : 'sobrou'}
      </p>
      <p className={`mt-1 text-3xl font-semibold leading-none tracking-tight tabular-nums ${faltou ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(Math.abs(dados.sobrou))}</p>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-600">
        <span>
          Entrou <b className="font-semibold text-lev-verde">{formatarReais(dados.entrou)}</b>
        </span>
        <span>
          Gastou <b className="font-semibold text-zinc-900">{formatarReais(dados.gastou)}</b>
        </span>
      </p>

      {dados.meses.length >= 2 && <GraficoSobrou meses={dados.meses} />}

      {dados.grupos.length > 0 && (
        <>
          <div aria-hidden className="mt-3 flex gap-1">
            {dados.grupos.map((g) => (
              <span key={g.grupo} className="h-2 rounded-full" style={{ flexGrow: g.pct, flexBasis: 0, backgroundColor: corDoGrupo(g.grupo) }} />
            ))}
            {resto > 0 && <span className="h-2 rounded-full bg-zinc-200" style={{ flexGrow: resto, flexBasis: 0 }} />}
          </div>
          <ul className="mt-2 flex flex-col">
            {dados.grupos.map((g) => (
              <li key={g.grupo} className="flex min-h-12 items-center gap-3 py-1">
                <IconeCategoria grupo={g.grupo} tamanho={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-zinc-900">{g.grupo}</span>
                  <span className="block text-sm text-zinc-600">{g.pct}%</span>
                </span>
                <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(g.total)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <Link href="/contas" className="flex min-h-11 items-center justify-center rounded-xl text-sm font-medium text-lev-destaque">
        {dados.maisGrupos > 0 ? `Ver mais ${dados.maisGrupos} ${dados.maisGrupos === 1 ? 'grupo' : 'grupos'}` : 'Ver o mês completo'}
      </Link>
    </section>
  )
}
