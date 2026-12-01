import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { InstituicaoDaArvore } from '@/lib/financas/investimentos'

const comSinal = (n: number) => `${n >= 0 ? '+' : '−'} ${formatarReais(Math.abs(n))}`

// Onde está o dinheiro, em três níveis que abrem e fecham: instituição (Clear) > classe (Ações, FIIs) > ativo (ticker).
// Sem JavaScript: usa <details>. A primeira instituição vem aberta.
export function ArvoreInvestimentos({ instituicoes }: { instituicoes: InstituicaoDaArvore[] }) {
  return (
    <section id="divisao" aria-label="Onde está o dinheiro" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Onde está o dinheiro</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {instituicoes.map((inst, i) => (
          <li key={inst.rotulo}>
            <details open={i === 0} className="group rounded-xl bg-zinc-50 ring-1 ring-zinc-100">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-zinc-900">{inst.rotulo}</span>
                  <span className="block text-sm text-zinc-600">{formatarPct(inst.pctTotal)} do total</span>
                </span>
                <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(inst.total)}</span>
              </summary>
              <ul className="flex flex-col gap-1 px-2 pb-2">
                {inst.classes.map((c) => (
                  <li key={c.rotulo}>
                    <details className="rounded-lg bg-lev-card ring-1 ring-zinc-100">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0">
                          <span className="block truncate text-base text-zinc-900">{c.rotulo}</span>
                          <span className="block text-sm text-zinc-600">
                            {c.ativos.length} {c.ativos.length === 1 ? 'ativo' : 'ativos'} · {formatarPct(c.pctInstituicao)} de {inst.rotulo}
                          </span>
                        </span>
                        <span className="shrink-0 text-base font-medium tabular-nums text-zinc-900">{formatarReais(c.total)}</span>
                      </summary>
                      <ul className="divide-y divide-zinc-100 px-3 pb-1">
                        {c.ativos.map((a) => (
                          <li key={a.id} className="flex items-start justify-between gap-3 py-2.5">
                            <span className="min-w-0">
                              <span className="block truncate text-base text-zinc-900">{a.nome}</span>
                              <span className="block text-sm text-zinc-600">
                                {a.detalhe ? `${a.detalhe} · ` : ''}
                                {formatarPct(a.pctClasse)} da classe · {formatarPct(a.pctTotal)} do total
                              </span>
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
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
