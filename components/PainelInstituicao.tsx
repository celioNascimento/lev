import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CategoriaDaAplicacao } from '@/components/CategoriaDaAplicacao'
import { NotaAplicado } from '@/components/NotaAplicado'
import { comSinal } from '@/components/PainelInvestimentos'
import { corDaPosicao, RoscaProporcoes } from '@/components/RoscaProporcoes'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { InstituicaoDaArvore } from '@/lib/financas/investimentos'
import { fatiasDaRosca, type DadosDaInstituicao } from '@/lib/financas/investimentos-telas'

const pct1 = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0)

// Uma instituição: o trio só dela, a rosca por tipo de ativo e, em cada tipo (que abre e fecha), os ativos com valor e porcentagens.
export function PainelInstituicao({ instituicao, painel, sugestoes }: DadosDaInstituicao) {
  const classes = instituicao.classes
  const fatias = fatiasDaRosca(classes.map((c) => ({ rotulo: c.rotulo, total: c.total })))

  return (
    <>
      <CabecalhoModulo
        rotulo="Total investido"
        titulo={instituicao.rotulo}
        voltar={{ href: '/contas/investimentos', rotulo: 'Investimentos' }}
        colunas={[
          { rotulo: 'Aplicado', valor: formatarReais(painel.aplicado) },
          { rotulo: 'Total investido', valor: formatarReais(painel.total) },
          { rotulo: 'Lucro', valor: comSinal(painel.lucro), tom: painel.lucro >= 0 ? 'bom' : 'ruim' },
        ]}
      >
        <NotaAplicado painel={painel} />
      </CabecalhoModulo>

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        <section aria-label="Por tipo de ativo" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <h2 className="text-xl font-medium text-zinc-900">Por tipo de ativo</h2>
          <p className="mt-1 text-sm text-zinc-600">
            {formatarPct(instituicao.pctTotal)} da carteira · {formatarReais(instituicao.total)}
          </p>
          <div className="mt-4">
            <RoscaProporcoes fatias={fatias} descricao={`Proporção de ${instituicao.rotulo} por tipo de ativo: ${fatias.map((f) => `${f.rotulo} ${formatarPct(f.pct)}`).join(', ')}`} />
          </div>

          <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
            {classes.map((c, n) => (
              <li key={c.rotulo}>
                <details open={n === 0} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2">
                    <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: corDaPosicao(n, classes.length) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium text-zinc-900">{c.rotulo}</span>
                      <span className="block text-sm text-zinc-600">
                        {c.ativos.length} {c.ativos.length === 1 ? 'ativo' : 'ativos'} · {formatarPct(c.pctInstituicao)} de {instituicao.rotulo}
                      </span>
                    </span>
                    <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(c.total)}</span>
                  </summary>
                  <Ativos ativos={c.ativos} instituicao={instituicao} sugestoes={sugestoes} />
                </details>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  )
}

function Ativos({ ativos, instituicao, sugestoes }: { ativos: InstituicaoDaArvore['classes'][number]['ativos']; instituicao: InstituicaoDaArvore; sugestoes: string[] }) {
  return (
    <ul className="mb-2 ml-6 divide-y divide-zinc-100 border-l border-zinc-100 pl-3">
      {ativos.map((a) => (
        <li key={a.id} className="flex items-start justify-between gap-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base text-zinc-900">{a.nome}</span>
            <span className="block text-sm text-zinc-600">
              {a.detalhe ? `${a.detalhe} · ` : ''}
              {formatarPct(a.pctClasse)} do tipo · {formatarPct(pct1(a.saldo, instituicao.total))} de {instituicao.rotulo}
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
  )
}
