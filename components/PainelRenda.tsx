import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { EditorCategoria } from '@/components/EditorCategoria'
import { SeloOculta } from '@/components/SeloOculta'
import { SEM_CATEGORIA_RENDA } from '@/lib/financas/categorias'
import { diaMes } from '@/lib/financas/fatura'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { EntradasDaCategoria } from '@/lib/financas/renda'

type Props = { dados: EntradasDaCategoria; mesAtual: string; gruposRenda: string[] }

// As entradas de uma categoria de renda no mês, da maior para a menor. Só apresenta: a lista já vem pronta e bate com o total do card.
export function PainelRenda({ dados, mesAtual, gruposRenda }: Props) {
  const { categoria, mes, total, quantidade, participacao, entradas } = dados
  const semCategoria = categoria === SEM_CATEGORIA_RENDA
  return (
    <>
      <CabecalhoModulo
        rotulo={`Entradas em ${categoria}`}
        titulo={categoria}
        mesAbaixo
        colunas={[
          { rotulo: 'Entradas', valor: String(quantidade) },
          { rotulo: 'Recebido', valor: formatarReais(total), tom: 'bom' },
          { rotulo: 'Do que entrou', valor: formatarPct(participacao) },
        ]}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas/renda', consulta: `categoria=${encodeURIComponent(categoria)}` }}
        voltar={{ href: `/contas?mes=${mes}`, rotulo: 'Mês' }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        {semCategoria && entradas.length > 0 && (
          <p className="rounded-2xl bg-amber-50 p-4 text-base text-amber-950 ring-1 ring-amber-200">
            Estas entradas ainda não têm categoria. Toque em &quot;Sem categoria&quot; para separar o que é salário, 13º, rendimento e assim por diante.
          </p>
        )}
        <section aria-label={`Entradas de ${categoria}`} className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          {entradas.length === 0 ? (
            <p className="text-base text-zinc-600">Nenhuma entrada nesta categoria neste mês.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {entradas.map((e) => e.reservada ? (
                // Escondida de quem lê: só texto neutro, dia e valor. Sem categoria e sem clique.
                <li key={e.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-base text-zinc-900">{e.descricao}</span>
                    <span className="block text-sm text-zinc-600">{diaMes(e.dia)}</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-base font-semibold tabular-nums text-lev-verde">+ {formatarReais(e.valor)}</span>
                </li>
              ) : (
                <li key={e.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-base text-zinc-900">{e.descricao}</span>
                    {e.nota && <span className="block text-sm text-zinc-700">{e.nota}</span>}
                    <span className="block text-sm text-zinc-600">{diaMes(e.dia)}</span>
                    <SeloOculta ate={e.ocultaAte} />
                    <EditorCategoria tipo="renda" transacao={{ id: e.id, descricao: e.descricao, grupo: categoria, nota: e.nota, ocultaAte: e.ocultaAte }} grupos={gruposRenda} />
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-base font-semibold tabular-nums text-lev-verde">+ {formatarReais(e.valor)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="px-1 text-sm text-zinc-600">A soma é a mesma de &quot;De onde veio o dinheiro&quot;: tudo o que entrou na conta corrente neste mês, por categoria de renda.</p>
      </main>
    </>
  )
}
