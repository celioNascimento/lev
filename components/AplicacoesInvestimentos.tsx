'use client'

import { CategoriaDaAplicacao } from '@/components/CategoriaDaAplicacao'
import { useFiltroInstituicao } from '@/hooks/useFiltroInstituicao'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { InstituicaoDaArvore } from '@/lib/financas/investimentos'

const comSinal = (n: number) => `${n >= 0 ? '+' : '−'} ${formatarReais(Math.abs(n))}`
const pct1 = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0)

// Suas aplicações: filtro Todos · Clear · Nubank..., e abaixo cada instituição com suas classes (Ações, FIIs, Renda fixa)
// e os ativos. Com uma instituição escolhida, total e porcentagens passam a ser dela.
export function AplicacoesInvestimentos({ instituicoes, sugestoes }: { instituicoes: InstituicaoDaArvore[]; sugestoes: string[] }) {
  const { escolhida, escolher } = useFiltroInstituicao()
  const visiveis = escolhida ? instituicoes.filter((i) => i.rotulo === escolhida) : instituicoes
  const totalGeral = instituicoes.reduce((s, i) => s + i.total, 0)
  const totalVisivel = visiveis.reduce((s, i) => s + i.total, 0)
  const unica = visiveis.length === 1 ? visiveis[0] : null

  return (
    <section id="aplicacoes" aria-label="Suas aplicações" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Suas aplicações</h2>

      {instituicoes.length > 1 && (
        <div role="group" aria-label="Filtrar por instituição" className="mt-3 flex flex-wrap gap-2">
          {[{ rotulo: 'Todos', valor: null as string | null }, ...instituicoes.map((i) => ({ rotulo: i.rotulo, valor: i.rotulo as string | null }))].map((f) => (
            <button
              key={f.rotulo}
              type="button"
              aria-pressed={escolhida === f.valor}
              onClick={() => escolher(f.valor)}
              className={`min-h-10 rounded-full px-3.5 text-sm font-semibold ${escolhida === f.valor ? 'bg-lev-destaque text-lev-fundo' : 'bg-zinc-100 text-zinc-700'}`}
            >
              {f.rotulo}
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 flex items-baseline justify-between gap-3 text-base">
        <span className="text-zinc-600">{unica && instituicoes.length > 1 ? `${unica.rotulo} · ${formatarPct(pct1(unica.total, totalGeral))} do total` : 'Total'}</span>
        <span className="text-xl font-semibold tabular-nums text-zinc-900">{formatarReais(totalVisivel)}</span>
      </p>

      <ul className="mt-2 flex flex-col gap-4">
        {visiveis.map((inst) => (
          <li key={inst.rotulo}>
            {!unica && (
              <p className="flex items-baseline justify-between gap-3 border-b border-zinc-100 pb-1 text-base">
                <span className="font-semibold text-zinc-900">{inst.rotulo}</span>
                <span className="tabular-nums text-zinc-700">{formatarReais(inst.total)}</span>
              </p>
            )}
            <ul className="mt-1 flex flex-col gap-1">
              {inst.classes.map((c, n) => (
                <li key={c.rotulo}>
                  <details open={n === 0} className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0">
                        <span className="block truncate text-base font-medium text-zinc-900">{c.rotulo}</span>
                        <span className="block text-sm text-zinc-600">
                          {c.ativos.length} {c.ativos.length === 1 ? 'ativo' : 'ativos'} · {formatarPct(c.pctInstituicao)} de {inst.rotulo}
                        </span>
                      </span>
                      <span className="shrink-0 text-base font-medium tabular-nums text-zinc-900">{formatarReais(c.total)}</span>
                    </summary>
                    <ul className="divide-y divide-zinc-100">
                      {c.ativos.map((a) => (
                        <li key={a.id} className="flex items-start justify-between gap-3 py-3">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-base text-zinc-900">{a.nome}</span>
                            <span className="block text-sm text-zinc-600">
                              {a.detalhe ? `${a.detalhe} · ` : ''}
                              {formatarPct(a.pctClasse)} da classe · {formatarPct(pct1(a.saldo, unica ? inst.total : totalGeral))} {unica ? `de ${inst.rotulo}` : 'do total'}
                            </span>
                            <CategoriaDaAplicacao id={a.id} categoria={a.categoria} outrasDoMesmoTipo={a.semCategoriaDoMesmoTipo} sugestoes={sugestoes} />
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-base font-semibold tabular-nums text-zinc-900">{formatarReais(a.saldo)}</span>
                            {a.lucro !== null && (
                              <span className={`block text-sm ${a.lucro >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}`}>
                                {comSinal(a.lucro)}
                                {a.lucroPct !== null && ` · ${formatarPct(a.lucroPct)}`}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
