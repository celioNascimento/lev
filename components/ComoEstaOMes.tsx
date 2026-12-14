import Link from 'next/link'
import { IconeCategoria } from '@/components/IconeCategoria'
import { corDoGrupo } from '@/lib/financas/icone-categoria'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { BlocoDoMes, MesDoGrafico } from '@/lib/home/mes-bloco'

// O bloco "Como está o mês" da tela inicial (opcional, a pessoa liga em Personalizar). Só desenha o que já foi calculado
// (`lib/home/mes-bloco.ts`). O cartão é sempre azul-marinho, nos dois temas, com texto claro.

const nomeDoMes = (mes: string) => rotuloMes(mes).split(' de ')[0].toLowerCase()
const siglaDoMes = (mes: string) => nomeDoMes(mes).slice(0, 3)

const ALTURA = 56
const LARGURA = 300

// Barras do "sobrou" de cada mês: as positivas sobem da linha, as negativas descem. O mês atual é dourado.
function GraficoSobrou({ meses }: { meses: MesDoGrafico[] }) {
  const maiorPositivo = Math.max(0, ...meses.map((m) => m.sobrou))
  const maiorNegativo = Math.max(0, ...meses.map((m) => -m.sobrou))
  const faixa = maiorPositivo + maiorNegativo || 1
  const linha = (maiorPositivo / faixa) * ALTURA
  const passo = LARGURA / meses.length
  const largura = Math.min(34, passo - 14)
  const descricao = meses.map((m) => `${nomeDoMes(m.mes)}: ${m.sobrou < 0 ? 'faltou ' : 'sobrou '}${formatarReais(Math.abs(m.sobrou))}`).join('; ')
  return (
    <div className="mt-4">
      <svg role="img" aria-label={`Sobrou nos últimos meses. ${descricao}`} viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="block h-14 w-full" preserveAspectRatio="none">
        {meses.map((m, i) => {
          const altura = Math.max(3, (Math.abs(m.sobrou) / faixa) * ALTURA)
          const x = i * passo + (passo - largura) / 2
          const y = m.sobrou >= 0 ? linha - altura : linha
          const atual = i === meses.length - 1
          return <rect key={m.mes} data-mes={m.mes} x={x} y={y} width={largura} height={altura} rx={5} fill={m.sobrou < 0 ? '#ffb4ab' : atual ? '#f2b83c' : 'rgba(255,255,255,0.28)'} />
        })}
      </svg>
      <div aria-hidden className="mt-1 flex">
        {meses.map((m) => (
          <span key={m.mes} className="flex-1 text-center text-xs text-[#c4c4e6]">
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
    <section
      aria-label={`Como está ${nome}`}
      className="rounded-3xl border border-[rgba(169,169,255,0.18)] p-5 text-white shadow-sm"
      style={{ background: 'linear-gradient(160deg, #25237f 0%, #17163f 55%, #15151d 100%)' }}
    >
      <p className="text-sm text-[#c4c4e6]">
        Como está {nome} · {faltou ? 'faltou' : 'sobrou'}
      </p>
      <p className={`mt-1.5 text-5xl font-semibold leading-none tracking-tight tabular-nums ${faltou ? 'text-[#ffb4ab]' : 'text-white'}`}>{formatarReais(Math.abs(dados.sobrou))}</p>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#c4c4e6]">
        <span>
          Entrou <b className="font-semibold text-[#7fe0b4]">{formatarReais(dados.entrou)}</b>
        </span>
        <span>
          Gastou <b className="font-semibold text-white">{formatarReais(dados.gastou)}</b>
        </span>
      </p>

      {dados.meses.length >= 2 && <GraficoSobrou meses={dados.meses} />}

      {dados.grupos.length > 0 && (
        <>
          <div aria-hidden className="mt-4 flex gap-1.5">
            {dados.grupos.map((g) => (
              <span key={g.grupo} className="h-2.5 rounded-full" style={{ flexGrow: g.pct, flexBasis: 0, backgroundColor: corDoGrupo(g.grupo) }} />
            ))}
            {resto > 0 && <span className="h-2.5 rounded-full bg-white/15" style={{ flexGrow: resto, flexBasis: 0 }} />}
          </div>
          <ul className="mt-4 flex flex-col gap-3">
            {dados.grupos.map((g) => (
              <li key={g.grupo} className="flex items-center gap-3">
                <IconeCategoria grupo={g.grupo} tamanho={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">{g.grupo}</span>
                  <span className="block text-sm text-[#c4c4e6]">{g.pct}%</span>
                </span>
                <span className="shrink-0 text-base font-semibold tabular-nums">{formatarReais(g.total)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <Link href="/contas" className="mt-2 flex min-h-11 items-center justify-center rounded-2xl text-sm font-medium text-[#d5d5ff]">
        {dados.maisGrupos > 0 ? `Ver mais ${dados.maisGrupos} ${dados.maisGrupos === 1 ? 'grupo' : 'grupos'}` : 'Ver o mês completo'}
      </Link>
    </section>
  )
}
