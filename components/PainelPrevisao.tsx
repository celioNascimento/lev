import { CreditCard, Hammer, Landmark, Minus, Plus } from 'lucide-react'
import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { GraficoSaldo } from '@/components/GraficoSaldo'
import { ListaParcelas } from '@/components/ListaParcelas'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { Bloco } from '@/components/VisaoGeral'
import { LinhaCategoria } from '@/components/LinhaCategoria'
import { ehEmProcessamento } from '@/lib/financas/categorias'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import { limiteFuturo, type Previsao } from '@/lib/financas/previsao'
import type { SaldosFuturos } from '@/lib/financas/saldos-futuros'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

// `saldos`: saldo inicial e previsto do mês. Sem ele (sem conta conectada ou sem renda), o topo mostra só o que deve sobrar ou o gasto previsto.
type Props = { previsao: Previsao; mes: string; mesAtual: string; saldos?: SaldosFuturos | null; serie?: SerieSaldo | null }

const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0]
const tom = (v: number) => (v < 0 ? ('ruim' as const) : undefined)

// Mês futuro: o mesmo esqueleto do mês atual, só que com valores previstos. É uma estimativa, não um extrato.
// Só apresenta o que a lib de previsão calculou.
export function PainelPrevisao({ previsao, mes, mesAtual, saldos = null, serie = null }: Props) {
  const { parcelas, porGrupo, renda, sobraPrevista, gastoPrevisto, saiDaConta, fatura, totalParcelas, totalReais, totalProjetos, projetos, mesesNaMedia } = previsao
  const maior = Math.max(1, ...porGrupo.map((g) => g.total))
  const base = mesesNaMedia.map((m) => nomeDoMes(m).slice(0, 3)).join(', ')
  const sobra = sobraPrevista ?? 0

  return (
    <>
      <CabecalhoModulo
        rotulo={saldos ? 'Saldos previstos das contas' : sobraPrevista === null ? `Previsão de gastos em ${nomeDoMes(mes)}` : sobra >= 0 ? 'Previsão: deve sobrar' : 'Previsão: deve faltar'}
        valor={saldos ? undefined : formatarReais(sobraPrevista === null ? gastoPrevisto : Math.abs(sobra))}
        colunas={saldos ? [{ rotulo: 'Saldo inicial', valor: formatarReais(saldos.inicial), tom: tom(saldos.inicial) }, { rotulo: 'Saldo previsto', valor: formatarReais(saldos.previsto), tom: tom(saldos.previsto) }] : undefined}
        grafico={saldos && serie ? <GraficoSaldo serie={serie} mes={mes} /> : undefined}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas', limite: limiteFuturo(mesAtual) }}
      />

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        <section aria-label="Visão geral prevista" className="grid grid-cols-2 gap-3">
          {saldos && <Bloco icone={<Landmark size={20} />} cor="bg-sky-100 text-sky-800" valor={formatarReais(saldos.previsto)} rotulo="Contas (previsto)" tom={saldos.previsto < 0 ? 'text-lev-vermelho' : undefined} />}
          <Bloco icone={<CreditCard size={20} />} cor="bg-violet-100 text-violet-800" valor={formatarReais(fatura)} rotulo="Fatura do cartão" />
          {renda !== null && <Bloco icone={<Plus size={20} />} cor="bg-emerald-100 text-emerald-800" valor={formatarReais(renda)} rotulo="Receitas" tom="text-lev-verde" />}
          <Bloco icone={<Minus size={20} />} cor="bg-rose-100 text-rose-800" valor={formatarReais(saiDaConta)} rotulo="Despesas na conta" />
          {totalProjetos > 0 && <Bloco icone={<Hammer size={20} />} cor="bg-amber-100 text-amber-800" valor={formatarReais(totalProjetos)} rotulo="Projetos" />}
        </section>

        <p className="rounded-2xl bg-lev-card px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
          {mesesNaMedia.length > 0
            ? `Estimativa: ${totalReais > 0 ? 'compras do cartão que já foram feitas para esta fatura, mais ' : ''}parcelas que já estão lançadas somadas ao que falta da média dos últimos ${mesesNaMedia.length === 1 ? 'mês' : `${mesesNaMedia.length} meses`} fechados (${base}), sem contar nada duas vezes. Compras grandes pontuais podem pesar na média.`
            : `Ainda não há um mês fechado para calcular a média. Por enquanto, a previsão mostra só ${totalReais > 0 ? 'o que já foi comprado no cartão e ' : ''}as parcelas já lançadas.`}
        </p>

        {renda === null && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-base text-amber-950 ring-1 ring-amber-200">
            Informe a renda da casa para ver quanto deve sobrar e os saldos previstos.{' '}
            <Link href="/contas/saude" className="font-semibold underline">
              Informar renda
            </Link>
          </p>
        )}

        <SecaoRecolhivel titulo="Como chegamos nisso" inicialAberta={false}>
          <dl className="mt-3 flex flex-col gap-2 text-base">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-zinc-700">Deve entrar</dt>
              <dd className="font-semibold text-lev-verde">{renda === null ? 'Renda não informada' : formatarReais(renda)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-zinc-700">Deve sair da conta</dt>
              <dd className="font-semibold text-zinc-900">− {formatarReais(saiDaConta)}</dd>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-zinc-700">Fatura do cartão</dt>
                <dd className="font-semibold text-zinc-900">− {formatarReais(fatura)}</dd>
              </div>
              <p className="text-sm text-zinc-600">
                Parcelas {formatarReais(totalParcelas)}
                {totalReais > 0 && `, já comprado ${formatarReais(totalReais)}`}, mais a média do que falta. O cartão conta no mês em que a fatura vence, nunca no da compra.
              </p>
            </div>
            {totalProjetos > 0 && (
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-zinc-700">Projetos</dt>
                  <dd className="font-semibold text-zinc-900">− {formatarReais(totalProjetos)}</dd>
                </div>
                <p className="text-sm text-zinc-600">O previsto de cada item no mês, menos o que já foi comprado e marcado naquele item. Compra de projeto não entra na média.</p>
              </div>
            )}
            {sobraPrevista !== null && (
              <div className="flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-2">
                <dt className="font-medium text-zinc-900">{sobra >= 0 ? 'Deve sobrar' : 'Deve faltar'}</dt>
                <dd className={`font-semibold ${sobra >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}`}>{formatarReais(Math.abs(sobra))}</dd>
              </div>
            )}
          </dl>
        </SecaoRecolhivel>

        {projetos.length > 0 && (
          <SecaoRecolhivel titulo="Projetos neste mês" rotulo="O que ainda falta comprar">
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
              {projetos.map((p) => (
                <li key={p.projetoId} className="py-1 first:pt-0 last:pb-0">
                  <Link href={`/projetos/${p.projetoId}`} aria-label={`Abrir o projeto ${p.nome}`} className="block rounded-xl py-2">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-base text-zinc-900">{p.nome}</span>
                      <span className="flex items-baseline gap-1 whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">
                        {formatarReais(p.falta)}
                        <span aria-hidden className="text-zinc-400">›</span>
                      </span>
                    </span>
                    <span className="mt-1 block text-sm text-zinc-600">
                      {p.jaGasto > 0 ? `Previsto ${formatarReais(p.previsto)}, já comprado ${formatarReais(p.jaGasto)}` : `Previsto ${formatarReais(p.previsto)}, nada comprado ainda`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </SecaoRecolhivel>
        )}

        <SecaoRecolhivel titulo="Onde o dinheiro deve ir" rotulo="Gastos previstos por categoria">
          {porGrupo.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Sem dados para prever este mês.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
              {porGrupo.map((g) => {
                const partes = [
                  g.parcelas > 0 ? `${formatarReais(g.parcelas)} em parcelas` : null,
                  g.reais > 0 ? `${formatarReais(g.reais)} já comprado` : null,
                  g.media > 0 ? `${formatarReais(g.media)} de média` : null,
                ].filter(Boolean)
                const processando = ehEmProcessamento(g.grupo)
                return (
                  <li key={g.grupo} className="py-1 first:pt-0 last:pb-0">
                    <LinhaCategoria href={`/contas/categoria?grupo=${encodeURIComponent(g.grupo)}&mes=${mes}`} rotulo={`Ver de onde vem o previsto de ${g.grupo}`} semToque={processando} grupo={g.grupo}>
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-base text-zinc-900">{g.grupo}</span>
                        <span className="flex items-baseline gap-1 whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">
                          {formatarReais(g.total)}
                          {!processando && <span aria-hidden className="text-zinc-400">›</span>}
                        </span>
                      </span>
                      <span className="mt-1.5 block h-2 rounded-full bg-zinc-100">
                        <span className={`block h-2 rounded-full ${processando ? 'bg-zinc-300' : 'bg-lev-destaque'}`} style={{ width: `${Math.max(3, (g.total / maior) * 100)}%` }} />
                      </span>
                      {partes.length > 0 && <span className="mt-1 block text-sm text-zinc-600">{partes.join(' + ')}</span>}
                    </LinhaCategoria>
                  </li>
                )
              })}
            </ul>
          )}
        </SecaoRecolhivel>

        <ListaParcelas parcelas={parcelas} total={totalParcelas} mes={mes} limite={3} verTodas={`/contas/cartao?mes=${mes}`} />
      </main>
    </>
  )
}
