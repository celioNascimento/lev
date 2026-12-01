'use client'

import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { Grupo, ModoAgrupar } from '@/lib/financas/investimentos'
import { useAgruparPor } from '@/hooks/useAgruparPor'

// Classes (não cores fixas) para acompanhar o tema escuro: o primeiro usa o destaque do tema.
const CORES = ['bg-lev-destaque', 'bg-lev-ouro', 'bg-teal-600', 'bg-zinc-400']
const comSinal = (n: number) => `${n >= 0 ? '+' : '−'} ${formatarReais(Math.abs(n))}`
const ABAS: { modo: ModoAgrupar; rotulo: string }[] = [
  { modo: 'tipo', rotulo: 'Tipo' },
  { modo: 'instituicao', rotulo: 'Instituição' },
  { modo: 'minhas', rotulo: 'Minhas categorias' },
  { modo: 'valor', rotulo: 'Valor' },
]

export function AgruparInvestimentos({ grupos }: { grupos: Record<ModoAgrupar, Grupo[]> }) {
  const { modo, setModo } = useAgruparPor('tipo')
  const lista = grupos[modo]
  const nenhumaCategoria = modo === 'minhas' && lista.every((g) => g.rotulo === 'Sem categoria')

  return (
    <section id="divisao" aria-label="Agrupar investimentos" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Onde está o dinheiro</h2>
      <div role="tablist" aria-label="Agrupar por" className="mt-3 flex flex-wrap gap-2">
        {ABAS.map((a) => (
          <button
            key={a.modo}
            type="button"
            role="tab"
            aria-selected={modo === a.modo}
            onClick={() => setModo(a.modo)}
            className={`rounded-full px-3.5 py-2 text-sm font-semibold ${modo === a.modo ? 'bg-lev-destaque text-lev-fundo' : 'bg-zinc-100 text-zinc-700'}`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-zinc-100" role="img" aria-label="Divisão do total pelo agrupamento escolhido">
        {lista.map((g, i) => (
          <div key={g.chave} className={CORES[i % CORES.length]} style={{ width: `${g.pct}%` }} />
        ))}
      </div>

      <ul className="mt-4 flex flex-col gap-3.5">
        {lista.map((g, i) => (
          <li key={g.chave} className="text-base">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-zinc-900">
                <span aria-hidden className={`h-3 w-3 rounded-sm ${CORES[i % CORES.length]}`} />
                {g.rotulo} <span className="text-sm text-zinc-500">{formatarPct(g.pct)}</span>
              </span>
              <span className="font-semibold text-zinc-900">{formatarReais(g.total)}</span>
            </div>
            <p className="mt-0.5 pl-[22px] text-sm text-zinc-600">
              {g.quantidade} {g.quantidade === 1 ? 'aplicação' : 'aplicações'}
              {g.lucro === null ? ' · lucro não informado pelo banco' : ` · Aplicado ${formatarReais(g.aplicado)} · `}
              {g.lucro !== null && (
                <span className={g.lucro >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}>
                  Lucro {comSinal(g.lucro)}
                  {g.lucroPct !== null && ` (${formatarPct(g.lucroPct)})`}
                </span>
              )}
              {g.lucro !== null && g.semValor > 0 && ` · ${g.semValor} sem lucro informado`}
            </p>
          </li>
        ))}
      </ul>

      {nenhumaCategoria && <p className="mt-4 text-sm text-zinc-600">Você ainda não criou categorias. Toque em “Dar categoria” em uma aplicação, lá embaixo.</p>}
    </section>
  )
}
