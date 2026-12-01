import { ArvoreInvestimentos } from '@/components/ArvoreInvestimentos'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CategoriaDaAplicacao } from '@/components/CategoriaDaAplicacao'
import { ACOES_TELA_INVESTIMENTOS } from '@/lib/menu-lev'
import { formatarDia, formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { PainelInvestimentos as Dados, PontoEvolucao } from '@/lib/financas/investimentos'

const SEM_SINAL = (n: number) => formatarReais(Math.abs(n))
const comSinal = (n: number) => `${n >= 0 ? '+' : '−'} ${SEM_SINAL(n)}`
const VISIVEIS = 8

export function PainelInvestimentos({ painel, evolucao = [] }: { painel: Dados; evolucao?: PontoEvolucao[] }) {
  const { itens } = painel
  const principais = itens.slice(0, VISIVEIS)
  const resto = itens.slice(VISIVEIS)

  return (
    <>
      <CabecalhoModulo
        rotulo="Total investido"
        titulo="Investimentos"
        acoes={ACOES_TELA_INVESTIMENTOS}
        colunas={[
          { rotulo: 'Aplicado', valor: formatarReais(painel.aplicado) },
          { rotulo: 'Total investido', valor: formatarReais(painel.total) },
          { rotulo: 'Lucro', valor: comSinal(painel.lucro), tom: painel.lucro >= 0 ? 'bom' : 'ruim' },
        ]}
      />

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        {painel.quantidade === 0 ? (
          <p className="rounded-2xl bg-lev-card p-5 text-base text-zinc-600 shadow-sm ring-1 ring-zinc-200">
            Nenhum investimento lido ainda. Eles chegam na próxima sincronização com o banco.
          </p>
        ) : (
          <>
            <section aria-label="Total consolidado" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
              <h2 className="text-xl font-medium text-zinc-900">Como o total se divide</h2>
              <dl className="mt-3 flex flex-col gap-2.5 text-base">
                <div className="flex justify-between gap-3">
                  <dt className="text-zinc-900">Total investido ({painel.quantidade})</dt>
                  <dd className="font-semibold text-zinc-900">{formatarReais(painel.total)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-zinc-700">Lucro calculado em {painel.comValor.quantidade} de {painel.quantidade}</dt>
                  <dd className="font-semibold text-zinc-900">{formatarReais(painel.comValor.saldo)}</dd>
                </div>
                <div className="flex justify-between gap-3 pl-4 text-sm">
                  <dt className="text-zinc-600">Aplicado</dt>
                  <dd className="text-zinc-900">{formatarReais(painel.comValor.aplicado)}</dd>
                </div>
                <div className="flex justify-between gap-3 pl-4 text-sm">
                  <dt className="text-zinc-600">Lucro</dt>
                  <dd className={painel.comValor.lucro >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}>
                    {comSinal(painel.comValor.lucro)}
                    {painel.comValor.lucroPct !== null && ` (${formatarPct(painel.comValor.lucroPct)})`}
                  </dd>
                </div>
                {painel.semValor.quantidade > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-700">Lucro não informado pelo banco ({painel.semValor.quantidade})</dt>
                    <dd className="font-semibold text-zinc-900">{formatarReais(painel.semValor.saldo)}</dd>
                  </div>
                )}
              </dl>
              {painel.semValor.quantidade > 0 && <p className="mt-3 text-sm text-zinc-600">Aplicado e Lucro, no topo, contam só as {painel.comValor.quantidade} aplicações em que o banco informa quanto você colocou. Nas outras (fundos e ações, por exemplo) o lucro não dá para calcular.</p>}
            </section>

            <ArvoreInvestimentos instituicoes={painel.arvore} />

            <Evolucao pontos={evolucao} />

            <section id="aplicacoes" aria-label="Suas aplicações" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
              <h2 className="text-xl font-medium text-zinc-900">Suas aplicações</h2>
              <ul className="mt-3 divide-y divide-zinc-100">
                {principais.map((i) => (
                  <Linha key={i.id} item={i} sugestoes={painel.categorias} />
                ))}
              </ul>
              {resto.length > 0 && (
                <details className="group mt-1">
                  <summary className="cursor-pointer list-none rounded-full py-2.5 text-center text-base font-semibold text-lev-destaque group-open:hidden">
                    Ver as outras {resto.length} aplicações
                  </summary>
                  <ul className="divide-y divide-zinc-100">
                    {resto.map((i) => (
                      <Linha key={i.id} item={i} sugestoes={painel.categorias} />
                    ))}
                  </ul>
                </details>
              )}
            </section>
          </>
        )}
      </main>
    </>
  )
}

function Linha({ item, sugestoes }: { item: Dados['itens'][number]; sugestoes: string[] }) {
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base text-zinc-900">{item.nome}</span>
        <span className="block text-sm text-zinc-600">{item.tipo}</span>
        <CategoriaDaAplicacao id={item.id} categoria={item.categoria} outrasDoMesmoTipo={item.semCategoriaDoMesmoTipo} sugestoes={sugestoes} />
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-base font-semibold text-zinc-900">{formatarReais(item.saldo)}</span>
        {item.lucro !== null && (
          <span className={`block text-sm ${item.lucro >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}`}>
            {comSinal(item.lucro)}
            {item.lucroPct !== null && ` · ${formatarPct(item.lucroPct)}`}
          </span>
        )}
      </span>
    </li>
  )
}

function Evolucao({ pontos }: { pontos: PontoEvolucao[] }) {
  const primeiro = pontos[0]
  const ultimo = pontos[pontos.length - 1]
  const L = 320
  const A = 90

  return (
    <section id="evolucao" aria-label="Evolução" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Evolução</h2>
      {pontos.length < 2 ? (
        <p className="mt-2 text-base text-zinc-600">
          O Lev começou a guardar o histórico agora. A curva aparece a partir do segundo dia de leitura.
        </p>
      ) : (
        (() => {
          const minimo = Math.min(...pontos.map((p) => p.saldo))
          const maximo = Math.max(...pontos.map((p) => p.saldo))
          const faixa = Math.max(1, maximo - minimo)
          const xs = (i: number) => (i / (pontos.length - 1)) * L
          const ys = (v: number) => A - 8 - ((v - minimo) / faixa) * (A - 16)
          const linha = pontos.map((p, i) => `${i === 0 ? 'M' : 'L'}${xs(i).toFixed(1)},${ys(p.saldo).toFixed(1)}`).join(' ')
          const dLucro = ultimo.lucro - primeiro.lucro
          return (
            <>
              <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Saldo de ${formatarReais(primeiro.saldo)} em ${formatarDia(primeiro.dia)} a ${formatarReais(ultimo.saldo)} em ${formatarDia(ultimo.dia)}`} className="mt-3 h-24 w-full">
                <path d={`${linha} L${L},${A} L0,${A} Z`} className="fill-lev-destaque" fillOpacity="0.12" />
                <path d={linha} fill="none" className="stroke-lev-destaque" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                <circle cx={L} cy={ys(ultimo.saldo)} r="3.5" className="fill-lev-ouro" />
              </svg>
              <p className="mt-2 text-sm text-zinc-600">
                {formatarDia(primeiro.dia)} a {formatarDia(ultimo.dia)}. Saldo de {formatarReais(primeiro.saldo)} para {formatarReais(ultimo.saldo)}; novos aportes entram nessa conta.
              </p>
              <p className={`mt-1 text-base font-semibold ${dLucro >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}`}>
                Lucro no período: {dLucro >= 0 ? '+' : '−'} {formatarReais(Math.abs(dLucro))}
              </p>
            </>
          )
        })()
      )}
    </section>
  )
}
