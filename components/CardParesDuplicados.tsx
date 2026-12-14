'use client'

import { ACOES_CONCILIACAO, useParesDuplicados, type AcoesConciliacao } from '@/hooks/useParesDuplicados'
import { MENSAGENS_CONCILIACAO, resumoDoQueHerda } from '@/lib/financas/conciliacao-erros'
import { formatarReais } from '@/lib/financas/formatar'
import type { ParSuspeito } from '@/lib/financas/pares-manual-banco'

const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
const quandoFoi = (dias: number) => (dias === 0 ? 'no mesmo dia' : dias === 1 ? '1 dia de diferença' : `${dias} dias de diferença`)

// Conferência: gasto lançado à mão que o banco parece ter trazido também. Nada se junta sozinho: a pessoa confirma cada par.
export function CardParesDuplicados({ pares, acoes = ACOES_CONCILIACAO }: { pares: ParSuspeito[]; acoes?: AcoesConciliacao }) {
  const h = useParesDuplicados(acoes)
  if (pares.length === 0) return null
  const ocupado = h.lendo || h.juntando || h.recusando

  return (
    <section aria-label="Parece duplicado: à mão e banco" className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Parece duplicado</h2>
      <p className="mt-2 text-base text-zinc-700">
        {pares.length === 1 ? 'Um gasto que você lançou à mão parece ser o mesmo que o banco trouxe.' : `${pares.length} gastos que você lançou à mão parecem ser os mesmos que o banco trouxe.`} Contando os dois, o gasto aparece em dobro.
      </p>
      {h.erro && <p role="alert" className="mt-2 text-base text-red-700">{h.erro}</p>}
      <ul className="mt-3 divide-y divide-zinc-100">
        {pares.map((p) => (
          <li key={p.chave} className="py-3 first:pt-0">
            <p className="text-base font-medium text-zinc-900">
              Você lançou {formatarReais(p.manual.valor)} em {dataCurta(p.manual.dia)}: {p.manual.descricao}
            </p>
            {p.ambiguo && <p className="text-sm text-zinc-600">O banco trouxe mais de um parecido. Escolha o que é o mesmo.</p>}
            <ul className="mt-2 space-y-3">
              {p.candidatos.map((c) => {
                const par = { manualId: p.manual.id, bancoId: c.id }
                const confirmando = h.alvo?.manualId === par.manualId && h.alvo?.bancoId === par.bancoId
                const bloqueio = c.conflitos[0] ? MENSAGENS_CONCILIACAO[`conflito:${c.conflitos[0]}`] : null
                return (
                  <li key={c.id} className="rounded-xl bg-zinc-50 p-3">
                    <p className="text-base text-zinc-900">
                      O banco trouxe {formatarReais(c.valor)} em {dataCurta(c.dia)}: {c.descricao}
                    </p>
                    <p className="text-sm text-zinc-600">{quandoFoi(c.dias)}{c.mesmaConta ? ' · mesma conta' : ''}</p>
                    {c.compartilhado && <p className="text-sm text-amber-800">Outro lançamento seu à mão também combina com este.</p>}
                    {bloqueio && <p className="mt-1 text-sm text-amber-800">{bloqueio}</p>}
                    {confirmando && h.herda ? (
                      <div className="mt-2">
                        <p className="text-base text-zinc-800">{resumoDoQueHerda(h.herda)} O valor passa a contar uma vez só nos seus números.</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button type="button" disabled={ocupado} onClick={() => void h.confirmar()} className="min-h-12 rounded-xl bg-lev-verde px-4 text-base font-medium text-white disabled:opacity-60">
                            {h.juntando ? 'Juntando…' : 'Juntar os dois'}
                          </button>
                          <button type="button" disabled={ocupado} onClick={h.voltar} className="min-h-12 rounded-xl px-4 text-base text-zinc-700 ring-1 ring-zinc-300 disabled:opacity-60">
                            Voltar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {!bloqueio && (
                          <button type="button" disabled={ocupado} onClick={() => void h.escolher(par)} className="min-h-12 rounded-xl bg-lev-verde px-4 text-base font-medium text-white disabled:opacity-60">
                            É o mesmo
                          </button>
                        )}
                        <button type="button" disabled={ocupado} onClick={() => void h.recusarPar(par)} className="min-h-12 rounded-xl px-4 text-base text-zinc-700 ring-1 ring-zinc-300 disabled:opacity-60">
                          São dois
                        </button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
