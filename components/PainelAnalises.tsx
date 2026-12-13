import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { EspacoNaBarra } from '@/components/EspacoNaBarra'
import type { Analise, LinhaDoComparativo } from '@/lib/analises/analise'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

const CARTAO = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'
const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

// "+ 20%", "− 67%" ou "novo" (sem gasto no mês anterior). O sinal vai escrito: a cor sozinha não basta.
export function rotuloDaVariacao(l: Pick<LinhaDoComparativo, 'variacaoPercentual' | 'diferenca'>): string {
  if (l.variacaoPercentual === null) return 'novo'
  if (l.variacaoPercentual === 0) return 'igual'
  return `${l.variacaoPercentual > 0 ? '+' : '−'} ${Math.abs(Math.round(l.variacaoPercentual))}%`
}

// Gastar mais que no mês anterior é o lado que pede cuidado (vermelho); gastar menos é o lado bom (verde).
const corDaDiferenca = (d: number) => (d > 0 ? 'text-lev-vermelho' : d < 0 ? 'text-lev-verde' : 'text-zinc-600')

function Vazio({ children }: { children: string }) {
  return <p className="mt-3 text-base text-zinc-600">{children}</p>
}

// A tela de análises: só mostra o que o Levia calculou (lib/analises/analise.ts). Nada aqui grava dado nem chama IA.
export function PainelAnalises({ analise }: { analise: Analise }) {
  const nomeAnterior = rotuloMes(analise.mesAnterior).split(' de ')[0]
  return (
    <>
      <CabecalhoModulo rotulo="Análises" modulo="analises" voltar={{ href: '/', rotulo: 'Início' }} espaco={<EspacoNaBarra />}>
        <p className="mt-2 text-base text-zinc-600">
          Hoje, {dataCurta(analise.hoje)}. O mês é comparado com {nomeAnterior} até o dia {analise.ateODia}.
        </p>
      </CabecalhoModulo>

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4 pb-8">
        <section aria-label="Em poucas palavras" className={CARTAO}>
          <h2 className="text-xl font-medium text-zinc-900">Em poucas palavras</h2>
          <ul className="mt-3 flex flex-col gap-2 text-base text-zinc-800">
            {analise.frases.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>

        <section aria-label="Pontos de atenção" className={CARTAO}>
          <h2 className="text-xl font-medium text-zinc-900">Pontos de atenção</h2>
          {analise.atencao.length === 0 ? (
            <Vazio>Nada pedindo atenção agora: nenhum teto no limite, nenhuma conta atrasada e a sobra do mês no azul.</Vazio>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
              {analise.atencao.map((p) => (
                <li key={p.id} className="py-3">
                  <p className="text-base font-medium text-zinc-900">
                    {p.titulo}
                    {p.urgente ? <span className="ml-2 rounded-full bg-lev-vermelho/10 px-2 py-0.5 text-sm font-medium text-lev-vermelho">Urgente</span> : null}
                  </p>
                  <p className="text-base text-zinc-600">{p.detalhe}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Mês contra mês" className={CARTAO}>
          <h2 className="text-xl font-medium text-zinc-900">Mês contra mês</h2>
          <p className="text-sm text-zinc-600">Gasto por categoria, até o dia {analise.ateODia}.</p>
          {analise.comparativo.length === 0 ? (
            <Vazio>Ainda não há gasto neste mês nem no anterior para comparar.</Vazio>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
              {analise.comparativo.map((l) => (
                <li key={l.grupo} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium text-zinc-900">{l.grupo}</span>
                    <span className="block text-sm text-zinc-600">
                      {formatarReais(l.atual)} agora · {formatarReais(l.anterior)} em {nomeAnterior}
                    </span>
                  </span>
                  <span className={`shrink-0 text-right text-base font-semibold tabular-nums ${corDaDiferenca(l.diferenca)}`}>
                    {rotuloDaVariacao(l)}
                    <span className="block text-sm font-normal">{l.diferenca === 0 ? '' : `${l.diferenca > 0 ? '+' : '−'} ${formatarReais(Math.abs(l.diferenca))}`}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Próximos 7 dias" className={CARTAO}>
          <h2 className="text-xl font-medium text-zinc-900">Próximos 7 dias</h2>
          {analise.proximosDias.length === 0 ? (
            <Vazio>Nenhuma conta a vencer nem compromisso nesta semana.</Vazio>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
              {analise.proximosDias.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <span className="w-14 shrink-0 text-base font-semibold tabular-nums text-zinc-900">{dataCurta(p.dia)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base text-zinc-900">{p.titulo}</span>
                    <span className="block text-sm text-zinc-600">
                      {p.tipo === 'conta' ? 'Conta a pagar' : p.tipo === 'tarefa' ? 'Tarefa' : 'Compromisso'}
                      {p.hora ? ` · ${p.hora}` : ''}
                    </span>
                  </span>
                  {p.detalhe ? <span className="shrink-0 text-base tabular-nums text-zinc-900">{p.detalhe}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  )
}
