import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { formatarDia, formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { PainelInvestimentos as Dados, PontoEvolucao } from '@/lib/financas/investimentos'

// Cores da divisão por tipo; o nome e a % ficam sempre escritos, a cor não carrega sozinha o sentido.
const CORES = ['#1e1c6e', '#d99a2b', '#2a7f8e', '#8c8ca3']
const SEM_SINAL = (n: number) => formatarReais(Math.abs(n))
const comSinal = (n: number) => `${n >= 0 ? '+' : '−'} ${SEM_SINAL(n)}`
const VISIVEIS = 8

export function PainelInvestimentos({ painel, evolucao = [] }: { painel: Dados; evolucao?: PontoEvolucao[] }) {
  const { fatias, itens } = painel
  const principais = itens.slice(0, VISIVEIS)
  const resto = itens.slice(VISIVEIS)

  return (
    <>
      <CabecalhoAzul
        rotulo="Investido no Nubank"
        valor={formatarReais(painel.total)}
        detalhes={[
          { rotulo: 'Aplicado', valor: formatarReais(painel.aplicado) },
          {
            rotulo: 'Lucro',
            valor: `${comSinal(painel.lucro)}${painel.lucroPct === null ? '' : ` (${formatarPct(painel.lucroPct)})`}`,
            tom: painel.lucro >= 0 ? 'bom' : 'ruim',
          },
        ]}
      />

      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        {painel.quantidade === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-base text-zinc-600 shadow-sm ring-1 ring-zinc-200">
            Nenhum investimento lido ainda. Eles chegam na próxima sincronização com o banco.
          </p>
        ) : (
          <>
            <section aria-label="Divisão por tipo" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
              <h2 className="font-display text-xl text-zinc-900">Onde está o dinheiro</h2>
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-zinc-100" role="img" aria-label="Divisão do total por tipo de investimento">
                {fatias.map((f, i) => (
                  <div key={f.rotulo} style={{ width: `${f.pct}%`, backgroundColor: CORES[i % CORES.length] }} />
                ))}
              </div>
              <ul className="mt-4 flex flex-col gap-2.5">
                {fatias.map((f, i) => (
                  <li key={f.rotulo} className="flex items-center justify-between gap-3 text-base">
                    <span className="flex items-center gap-2.5 text-zinc-900">
                      <span aria-hidden className="h-3 w-3 rounded-sm" style={{ backgroundColor: CORES[i % CORES.length] }} />
                      {f.rotulo} <span className="text-sm text-zinc-500">{formatarPct(f.pct)}</span>
                    </span>
                    <span className="font-semibold text-zinc-900">{formatarReais(f.total)}</span>
                  </li>
                ))}
              </ul>
              {painel.comValorAplicado < painel.quantidade && (
                <p className="mt-4 text-sm text-zinc-600">
                  O lucro soma só as {painel.comValorAplicado} de {painel.quantidade} aplicações que informam o valor aplicado. Fundos e ações não informam.
                </p>
              )}
            </section>

            <Evolucao pontos={evolucao} />

            <section aria-label="Suas aplicações" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
              <h2 className="font-display text-xl text-zinc-900">Suas aplicações</h2>
              <ul className="mt-3 divide-y divide-zinc-100">
                {principais.map((i) => (
                  <Linha key={i.id} item={i} />
                ))}
              </ul>
              {resto.length > 0 && (
                <details className="group mt-1">
                  <summary className="cursor-pointer list-none rounded-full py-2.5 text-center text-base font-semibold text-lev-azul group-open:hidden">
                    Ver as outras {resto.length} aplicações
                  </summary>
                  <ul className="divide-y divide-zinc-100">
                    {resto.map((i) => (
                      <Linha key={i.id} item={i} />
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

function Linha({ item }: { item: Dados['itens'][number] }) {
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <span className="min-w-0">
        <span className="block truncate text-base text-zinc-900">{item.nome}</span>
        <span className="block text-sm text-zinc-600">{item.tipo}</span>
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
    <section aria-label="Evolução" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="font-display text-xl text-zinc-900">Evolução</h2>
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
                <path d={`${linha} L${L},${A} L0,${A} Z`} fill="#1e1c6e" fillOpacity="0.08" />
                <path d={linha} fill="none" stroke="#1e1c6e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                <circle cx={L} cy={ys(ultimo.saldo)} r="3.5" fill="#d99a2b" />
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
