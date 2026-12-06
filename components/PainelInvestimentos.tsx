import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { EspacoNaBarra } from '@/components/EspacoNaBarra'
import { ListaDeCards } from '@/components/ListaDeCards'
import { NotaAplicado } from '@/components/NotaAplicado'
import { corDaPosicao, RoscaProporcoes } from '@/components/RoscaProporcoes'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { PainelInvestimentos as Dados } from '@/lib/financas/investimentos'
import { fatiasDaRosca, slugInstituicao } from '@/lib/financas/investimentos-telas'
import { LISTA_INVESTIMENTOS } from '@/lib/listas-contas'

export const comSinal = (n: number) => `${n >= 0 ? '+' : '−'} ${formatarReais(Math.abs(n))}`

// Visão geral dos investimentos: o trio da carteira toda e a rosca com a proporção de cada instituição.
// Tocar numa instituição abre a tela dela (tipos e ativos).
export function PainelInvestimentos({ painel }: { painel: Dados }) {
  const instituicoes = painel.arvore
  const fatias = fatiasDaRosca(instituicoes.map((i) => ({ rotulo: i.rotulo, total: i.total })))

  return (
    <>
      <CabecalhoModulo
        rotulo="Total investido"
        titulo="Investimentos"
        colunas={[
          { rotulo: 'Aplicado', valor: formatarReais(painel.aplicado) },
          { rotulo: 'Total investido', valor: formatarReais(painel.total) },
          { rotulo: 'Lucro', valor: comSinal(painel.lucro), tom: painel.lucro >= 0 ? 'bom' : 'ruim' },
        ]}
        espaco={<EspacoNaBarra />}
      >
        <NotaAplicado painel={painel} />
      </CabecalhoModulo>

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        {painel.quantidade === 0 ? (
          <p className="rounded-2xl bg-lev-card p-5 text-base text-zinc-600 shadow-sm ring-1 ring-zinc-200">
            Nenhum investimento lido ainda. Eles chegam na próxima sincronização com o banco.
          </p>
        ) : (
          <section aria-label="Por instituição" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-xl font-medium text-zinc-900">Por instituição</h2>
            <div className="mt-4">
              <RoscaProporcoes fatias={fatias} descricao={`Proporção do total por instituição: ${fatias.map((f) => `${f.rotulo} ${formatarPct(f.pct)}`).join(', ')}`} />
            </div>
            <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
              {instituicoes.map((inst, i) => (
                <li key={inst.rotulo}>
                  <Link href={`/contas/investimentos/${slugInstituicao(inst.rotulo)}`} className="flex min-h-14 items-center gap-3 py-2">
                    <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: corDaPosicao(i, instituicoes.length) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium text-zinc-900">{inst.rotulo}</span>
                      <span className="block text-sm text-zinc-600">{formatarPct(inst.pctTotal)} do total</span>
                    </span>
                    <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(inst.total)}</span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-zinc-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ListaDeCards secoes={LISTA_INVESTIMENTOS} />
      </main>
    </>
  )
}
