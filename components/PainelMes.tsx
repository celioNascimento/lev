import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CabecalhoSaldos } from '@/components/CabecalhoSaldos'
import { AtualizarSaldosNaBarra } from '@/components/AtualizarSaldosNaBarra'
import { EspacoNaBarra } from '@/components/EspacoNaBarra'
import { VisaoGeral } from '@/components/VisaoGeral'
import { CartaoEmAndamento } from '@/components/CartaoEmAndamento'
import { EditorCategoria } from '@/components/EditorCategoria'
import { SeloOculta } from '@/components/SeloOculta'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { PrimeirosPassos } from '@/components/PrimeirosPassos'
import type { ResumoCaixa } from '@/lib/financas/caixa'
import type { CartaoEmAndamento as DadosAndamento } from '@/lib/financas/cartao-andamento'
import { colunasDe } from '@/lib/financas/colunas-saldos'
import { diaMes } from '@/lib/financas/fatura'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { Painel } from '@/lib/financas/painel'
import { BarrasDoMes, LegendaDasBarras } from '@/components/BarrasDoMes'
import type { ResumoRenda } from '@/lib/financas/renda'
import { SEM_CATEGORIA_RENDA, ehEmProcessamento } from '@/lib/financas/categorias'
import { LinhaCategoria } from '@/components/LinhaCategoria'
import type { SaldosDoMes } from '@/lib/financas/saldos'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'
import { limiteFuturo } from '@/lib/financas/previsao'
import { ACOES_MES } from '@/lib/listas-contas'
import type { Cartao, ContaCorrente } from '@/services/financas-repo'

type Props = {
  // `resumo` é a aba Mês; `categorias` é a tela própria com todas as categorias de gastos e de entradas.
  tela?: 'resumo' | 'categorias'
  painel: Painel
  // Os quatro números do mês, pelo caixa: entrou, saiu da conta, fatura e o que sobrou.
  caixa: ResumoCaixa
  cartoes: Cartao[]
  contas?: ContaCorrente[]
  mes: string
  mesAtual: string
  hoje?: string // AAAA-MM-DD, para o "atualizado hoje às ..."
  proximoVencimento?: string // AAAA-MM-DD
  grupos?: string[]
  // Saldo no começo do mês, o de hoje e o previsto. Sem ele, o topo mostra só quanto sobrou ou faltou.
  saldos?: SaldosDoMes | null
  // A linha do saldo ao longo do mês, para o gráfico do topo. Sem ela, não há gráfico.
  serie?: SerieSaldo | null
  // Só no mês atual: as compras do cartão que já vão para a próxima fatura.
  andamento?: DadosAndamento | null
  // De onde veio o dinheiro: as entradas do mês por categoria de renda. Sem ele, o card não aparece.
  renda?: ResumoRenda | null
  // O que entrou no mês passado, por categoria de renda (para comparar as barras). Sem ele, o card mostra só este mês.
  rendaAnterior?: Record<string, number> | null
  // O mesmo saldo e a mesma linha somados aos investimentos (só quando há histórico no mês) e o dia em que o histórico começou.
}

// Quantas linhas cada lista mostra na aba Mês; o resto fica na tela de categorias.
const GASTOS_NO_RESUMO = 5
const ENTRADAS_NO_RESUMO = 3
const ROTA_CATEGORIAS = '/contas/categorias-do-mes'

function diferenca(total: number, anterior: number): string | null {
  if (anterior <= 0) return null // categoria nova neste mês: não há com o que comparar
  const d = Math.round((total - anterior) * 100) / 100
  if (Math.abs(d) < 1) return null
  return d > 0 ? `${formatarReais(d)} a mais que no mês passado` : `${formatarReais(-d)} a menos que no mês passado`
}

// Só apresenta: recebe tudo pronto e não busca nada.
export function PainelMes({ tela = 'resumo', painel, caixa, cartoes, contas = [], mes, mesAtual, hoje = '', proximoVencimento, grupos = [], saldos = null, serie = null, andamento = null, renda = null, rendaAnterior = null }: Props) {
  const { resumo, linhas: todasLinhas, revisar, mesAnteriorTemDados } = painel
  const naAba = tela === 'resumo'
  const linhas = naAba ? todasLinhas.slice(0, GASTOS_NO_RESUMO) : todasLinhas
  const entradasDaTela = renda ? (naAba ? renda.porCategoria.slice(0, ENTRADAS_NO_RESUMO) : renda.porCategoria) : []
  const verCategorias = `${ROTA_CATEGORIAS}?mes=${mes}`
  // Mesma escala para este mês e o passado, em todas as linhas do card.
  const comparar = mesAnteriorTemDados
  const maior = Math.max(1, ...linhas.map((l) => Math.max(l.total, comparar ? l.anterior : 0)))
  // Conta nova, sem nada ainda: em vez de zeros, mostra por onde começar.
  const semNada = contas.length === 0 && cartoes.length === 0 && linhas.length === 0 && (renda?.porCategoria.length ?? 0) === 0
  const maiorRenda = Math.max(1, ...(renda?.porCategoria ?? []).map((c) => Math.max(c.total, comparar ? (rendaAnterior?.[c.categoria] ?? 0) : 0)))

  const gastosDoMes = (
    <SecaoRecolhivel titulo="Onde o dinheiro foi" rotulo="Gastos por categoria">
      <p className="mt-1 text-sm text-zinc-600">O que foi gasto neste mês, pela data da compra (no cartão também).</p>
      {mesAnteriorTemDados && linhas.length > 0 && <LegendaDasBarras cor="destaque" />}
      {linhas.length === 0 ? (
        <p className="mt-2 text-base text-zinc-600">Nenhum gasto registrado neste mês.</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
          {linhas.map((l) => {
            const processando = ehEmProcessamento(l.grupo)
            const dif = mesAnteriorTemDados && !processando ? diferenca(l.total, l.anterior) : null
            return (
              <li key={l.grupo} className="py-1 first:pt-0 last:pb-0">
                <LinhaCategoria href={`/contas/categoria?grupo=${encodeURIComponent(l.grupo)}&mes=${mes}`} rotulo={`Ver os gastos de ${l.grupo}`} semToque={processando} grupo={l.grupo}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-base text-zinc-900">
                      {l.grupo} <span className="text-sm text-zinc-500">{formatarPct((l.total / Math.max(1, resumo.gastou)) * 100)}</span>
                    </span>
                    <span className="flex items-baseline gap-1 text-base font-semibold text-zinc-900">
                      {formatarReais(l.total)}
                      {!processando && <span aria-hidden className="text-zinc-400">›</span>}
                    </span>
                  </span>
                  <BarrasDoMes total={l.total} anterior={comparar && !processando ? l.anterior : null} escala={maior} cor="destaque" apagada={processando} />
                  {dif && <span className="mt-1 block text-sm text-zinc-600">{dif}</span>}
                </LinhaCategoria>
              </li>
            )
          })}
        </ul>
      )}
      {naAba && todasLinhas.length > GASTOS_NO_RESUMO && (
        <Link href={verCategorias} className="flex min-h-11 items-center text-base font-semibold text-lev-destaque">
          Ver todas as {todasLinhas.length} categorias
        </Link>
      )}
    </SecaoRecolhivel>
  )

  const entradasDoMes = renda ? (
  <SecaoRecolhivel titulo="De onde veio o dinheiro" rotulo="Entradas por categoria">
        <p className="mt-1 text-sm text-zinc-600">O que entrou na conta corrente neste mês, por categoria de renda.</p>
        {comparar && rendaAnterior && renda.porCategoria.length > 0 && <LegendaDasBarras cor="verde" />}
        {renda.porCategoria.length === 0 ? (
          <p className="mt-2 text-base text-zinc-600">Nenhuma entrada registrada neste mês.</p>
        ) : (
          <>
            {renda.semCategoria.quantidade > 0 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-950 ring-1 ring-amber-200">
                {renda.semCategoria.quantidade === 1 ? '1 entrada ainda sem categoria' : `${renda.semCategoria.quantidade} entradas ainda sem categoria`} ({formatarReais(renda.semCategoria.total)}). Toque em &quot;{SEM_CATEGORIA_RENDA}&quot; para separar.
              </p>
            )}
            <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
              {entradasDaTela.map((l) => {
                const processando = ehEmProcessamento(l.categoria)
                const dif = comparar && !processando && rendaAnterior ? diferenca(l.total, rendaAnterior[l.categoria] ?? 0) : null
                return (
                <li key={l.categoria} className="py-1 first:pt-0 last:pb-0">
                  <LinhaCategoria href={`/contas/renda?categoria=${encodeURIComponent(l.categoria)}&mes=${mes}`} rotulo={`Ver as entradas de ${l.categoria}`} semToque={processando}>
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-base text-zinc-900">
                        {l.categoria} <span className="text-sm text-zinc-500">{formatarPct((l.total / Math.max(1, renda.total)) * 100)}</span>
                      </span>
                      <span className="flex items-baseline gap-1 text-base font-semibold text-lev-verde">
                        {formatarReais(l.total)}
                        {!processando && <span aria-hidden className="text-zinc-400">›</span>}
                      </span>
                    </span>
                    <BarrasDoMes total={l.total} anterior={comparar && !processando ? (rendaAnterior?.[l.categoria] ?? 0) : null} escala={maiorRenda} cor="verde" apagada={processando} />
                    {dif && <span className="mt-1 block text-sm text-zinc-600">{dif}</span>}
                  </LinhaCategoria>
                </li>
                )
              })}
            </ul>
          </>
        )}
      {naAba && renda && renda.porCategoria.length > ENTRADAS_NO_RESUMO && (
        <Link href={verCategorias} className="flex min-h-11 items-center text-base font-semibold text-lev-destaque">
          Ver todas as {renda.porCategoria.length} entradas
        </Link>
      )}
    </SecaoRecolhivel>
  ) : null

  if (!naAba) {
    return (
      <>
        <CabecalhoModulo rotulo="Categorias do mês" titulo="Categorias do mês" mesAbaixo mes={{ atual: mes, hoje: mesAtual, rota: ROTA_CATEGORIAS, limite: limiteFuturo(mesAtual) }} />
        <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
          <Link href={`/contas?mes=${mes}`} className="flex min-h-11 items-center gap-1 text-base font-semibold text-lev-destaque">
            <ChevronLeft aria-hidden size={18} />
            Voltar ao mês
          </Link>
          {gastosDoMes}
          {entradasDoMes}
        </main>
      </>
    )
  }

  return (
    <>
      {saldos && serie ? (
        <CabecalhoSaldos
          rotulo="Saldos das contas"
          mes={{ atual: mes, hoje: mesAtual, rota: '/contas', limite: limiteFuturo(mesAtual) }}
          saldos={saldos}
          serie={serie}
          acoes={ACOES_MES}
          espaco={<EspacoNaBarra />}
          atualizar={<AtualizarSaldosNaBarra />}
        />
      ) : (
        <CabecalhoModulo
          rotulo={saldos ? 'Saldos das contas' : caixa.sobrou >= 0 ? 'Sobrou no mês' : 'Faltou no mês'}
          valor={saldos ? undefined : formatarReais(Math.abs(caixa.sobrou))}
          colunas={saldos ? colunasDe(saldos) : undefined}
          mes={{ atual: mes, hoje: mesAtual, rota: '/contas', limite: limiteFuturo(mesAtual) }}
          acoes={ACOES_MES}
          espaco={<EspacoNaBarra />}
          atualizar={<AtualizarSaldosNaBarra />}
        />
      )}

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        {semNada && <PrimeirosPassos />}

        <VisaoGeral contas={contas} cartoes={cartoes} caixa={caixa} mes={mes} hoje={hoje} />

        <section aria-label="Resultado do mês" className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-medium text-zinc-900">{caixa.sobrou >= 0 ? 'Sobrou' : 'Faltou'}</h2>
            <p className={`text-xl font-semibold tabular-nums ${caixa.sobrou >= 0 ? 'text-lev-verde' : 'text-lev-vermelho'}`}>{formatarReais(Math.abs(caixa.sobrou))}</p>
          </div>
          <p className="mt-1 text-sm text-zinc-600">
            Entrou − saiu da conta − fatura do cartão.{' '}
            {caixa.faturaPaga
              ? 'A fatura já foi paga neste mês.'
              : caixa.faturaAberta
                ? `A fatura está em aberto${proximoVencimento ? `, vence ${diaMes(proximoVencimento)}` : ''}.`
                : 'Nenhuma fatura deste mês.'}{' '}
            O cartão conta no mês em que a fatura vence, nunca no da compra.
          </p>
        </section>

        {andamento && mes === mesAtual && <CartaoEmAndamento dados={andamento} />}

        {gastosDoMes}

        {entradasDoMes}

        {revisar.length > 0 && (
          <section aria-label="Para revisar" className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
            <h2 className="text-xl font-medium text-amber-950">Para revisar</h2>
            <p className="mt-1 text-base text-amber-950">O Levia não soube em que categoria colocar estes gastos.</p>
            <ul className="mt-3 flex flex-col gap-2">
              {revisar.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 text-base text-amber-950">
                  <span className="min-w-0">
                    <span className="block truncate">{r.descricao}</span>
                    {r.nota && <span className="block text-sm">{r.nota}</span>}
                    <SeloOculta ate={r.ocultaAte} />
                    <EditorCategoria transacao={{ id: r.id, descricao: r.descricao, grupo: 'Outros', nota: r.nota, ocultaAte: r.ocultaAte }} grupos={grupos} rotulo="Dar uma categoria" />
                  </span>
                  <span className="font-semibold">{formatarReais(r.valor)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

      </main>

    </>
  )
}
