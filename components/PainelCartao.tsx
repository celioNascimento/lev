import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { AcoesCartao } from '@/components/AcoesCartao'
import { PagamentosFatura, type CartaoOpcao } from '@/components/PagamentosFatura'
import type { PagamentoFatura } from '@/lib/financas/caixa'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CardCartao } from '@/components/CardCartao'
import { ConfirmarFatura } from '@/components/ConfirmarFatura'
import { IconeCategoria } from '@/components/IconeCategoria'
import { EditorCategoria } from '@/components/EditorCategoria'
import { MarcarContaAPagar } from '@/components/MarcarContaAPagar'
import { MarcarProjeto } from '@/components/MarcarProjeto'
import { MarcarVeiculo, type OpcaoVeiculo } from '@/components/MarcarVeiculo'
import { SeloOculta } from '@/components/SeloOculta'
import { MenuCategorias } from '@/components/MenuCategorias'
import type { PainelCartao as Dados } from '@/lib/financas/cartao'
import { ehEmProcessamento } from '@/lib/financas/categorias'
import type { DadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import type { ItemConfirmacao } from '@/lib/financas/confirmar-fatura'
import { valorDaFatura } from '@/lib/financas/cartao-fatura'
import type { ConferenciaFatura, ResumoFatura } from '@/lib/financas/fatura-exata'
import { formatarDia, formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import { limiteFuturo } from '@/lib/financas/previsao'
import { ACOES_CARTAO_DETALHE } from '@/lib/listas-contas'
import type { Cartao } from '@/services/financas-repo'
import type { OpcaoProjeto } from '@/services/projetos-repo'

// Quantas categorias aparecem no resumo da tela do cartão; as demais ficam na tela de compras.
const GRUPOS_NO_RESUMO = 5

// A fatura do mês (mês do vencimento), conferida com o total digitado do app. Sem ela, a tela mostra só as compras.
export type FaturaDoMes = {
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
  hoje?: string // dia de hoje (AAAA-MM-DD), para o "Registrar pagamento"
  pagaEm?: string | null // dia do pagamento marcado à mão
  // Fatura que fechou e ainda não teve o total confirmado: mostra o card "Confirme a fatura" no topo.
  confirmacao?: { fechamento: string; somaFatura: number; itens: ItemConfirmacao[] } | null
}
type Props = { tela?: 'resumo' | 'compras'; painel: Dados; cartoes: Cartao[]; mes: string; mesAtual: string; grupo: string | null; grupos?: string[]; fatura?: FaturaDoMes | null; faturas?: ResumoFatura[]; rota?: string; pagamentos?: PagamentoFatura[]; opcoesCartao?: CartaoOpcao[]; projetos?: OpcaoProjeto[]; veiculos?: OpcaoVeiculo[]; contaDaSaida?: DadosDaSaida }

export function PainelCartao({ tela = 'resumo', painel, cartoes, mes, mesAtual, grupo, grupos = [], fatura: faturaDoMes = null, faturas = [], rota = '/contas/cartao', pagamentos = [], opcoesCartao = [], projetos = [], veiculos = [], contaDaSaida }: Props) {
  const conf = faturaDoMes?.conferencia ?? null
  const nomeDoMes = rotuloMes(mes).split(' de ')[0]
  const vf = conf ? valorDaFatura(conf, faturaDoMes?.sugestaoPluggy ?? null) : null
  const fatura = vf ? vf.valor : cartoes.reduce((s, c) => s + c.faturaAtual, 0)
  const limite = cartoes.reduce((s, c) => s + (c.limite ?? 0), 0)
  const disponivel = cartoes.reduce((s, c) => s + (c.limiteDisponivel ?? 0), 0)
  const temLimite = limite > 0
  const usado = limite - disponivel
  const alemDaFatura = Math.round((usado - fatura) * 100) / 100
  // As compras moram numa tela própria (`<rota>/compras`); a tela do cartão mostra só o resumo e leva até lá.
  const resumo = tela === 'resumo'
  const rotaCompras = `${rota}/compras`
  const filtro = (g: string | null) => `${rotaCompras}?mes=${mes}${g ? `&grupo=${encodeURIComponent(g)}` : ''}`

  return (
    <>
      <CabecalhoModulo
        rotulo={!resumo ? 'Compras do cartão' : vf ? 'Detalhes do cartão' : 'Fatura atual do cartão'}
        titulo={resumo ? 'Detalhes do cartão' : 'Compras do cartão'}
        mesAbaixo
        valor={vf || !resumo ? undefined : formatarReais(fatura)}
        voltar={resumo ? { href: '/contas/cartao', rotulo: 'Cartões' } : { href: `${rota}?mes=${mes}`, rotulo: 'Cartão' }}
        acoes={ACOES_CARTAO_DETALHE}
        mes={{ atual: mes, hoje: mesAtual, rota: resumo ? rota : rotaCompras, limite: limiteFuturo(mesAtual), consulta: grupo ? `grupo=${encodeURIComponent(grupo)}` : undefined }}
             />

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        {resumo && (
          <>
        {faturaDoMes?.confirmacao && (
          <ConfirmarFatura
            key={`${faturaDoMes.contaId}-${mes}-${faturaDoMes.confirmacao.itens.map((i) => `${i.id}${i.atual}`).join(',')}`}
            contaId={faturaDoMes.contaId}
            mes={mes}
            fechamento={faturaDoMes.confirmacao.fechamento}
            somaFatura={faturaDoMes.confirmacao.somaFatura}
            itens={faturaDoMes.confirmacao.itens}
          />
        )}
        {faturaDoMes && (
          <CardCartao
            nome={cartoes[0]?.nome ?? 'Cartão'}
            conferencia={faturaDoMes.conferencia}
            contaId={faturaDoMes.contaId}
            sugestaoPluggy={faturaDoMes.sugestaoPluggy}
            limite={temLimite ? { limite, usado, disponivel } : null}
            hoje={faturaDoMes.hoje}
            pagaEm={faturaDoMes.pagaEm}
          />
        )}
        {faturaDoMes && <AcoesCartao contaId={faturaDoMes.contaId} mes={mes} faturas={faturas} />}
        {/* Pagamentos feitos na conta que contam neste mês: aqui a pessoa diz em que mês cada um conta (e de qual cartão, se houver vários). */}
        <PagamentosFatura pagamentos={pagamentos} cartoes={opcoesCartao} />

        {(painel.parcelasFuturas > 0 || (temLimite && alemDaFatura >= 50)) && (
          <section aria-label="Parcelas e compras futuras" className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-xl font-medium text-zinc-900">Já comprometido</h2>
            {painel.parcelasFuturas > 0 && (
              <p className="mt-1 text-base text-zinc-600">
                {formatarReais(painel.parcelasFuturas)} em parcelas que ainda vão chegar, somadas pelas compras com “2/5” no nome.
              </p>
            )}
            {temLimite && alemDaFatura >= 50 && (
              <p className="mt-1 text-base text-zinc-600">
                O limite usado passa da fatura em {formatarReais(alemDaFatura)}. São parcelas futuras ou compras ainda não faturadas; o banco não detalha quais.
              </p>
            )}
          </section>
        )}

        {painel.grupos.length > 0 && (
          <section id="analise" aria-label="Gastos por categoria" className="scroll-mt-4 rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-xl font-medium text-zinc-900">Gastos por categoria</h2>
            <ul className="mt-3 flex flex-col">
              {painel.grupos.slice(0, GRUPOS_NO_RESUMO).map((g) => {
                const processando = ehEmProcessamento(g.grupo)
                const conteudo = (
                  <>
                    <IconeCategoria grupo={g.grupo} tamanho={32} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-base text-zinc-900">{g.grupo}</span>
                        <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(g.total)}</span>
                      </span>
                      <span className="mt-1 block h-2 rounded-full bg-zinc-100">
                        <span className={`block h-2 rounded-full ${processando ? 'bg-zinc-300' : 'bg-lev-destaque'}`} style={{ width: `${Math.max(3, painel.total > 0 ? (g.total / painel.total) * 100 : 0)}%` }} />
                      </span>
                    </span>
                  </>
                )
                return (
                  <li key={g.grupo}>
                    {processando ? (
                      <div className="flex min-h-12 items-center gap-3 py-1.5">{conteudo}</div>
                    ) : (
                      <Link href={filtro(g.grupo)} className="flex min-h-12 items-center gap-3 py-1.5">
                        {conteudo}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
            {painel.grupos.length > GRUPOS_NO_RESUMO && (
              <Link href={filtro(null)} className="flex min-h-11 items-center text-base font-semibold text-lev-destaque">
                Ver todas as {painel.grupos.length} categorias
              </Link>
            )}
          </section>
        )}

        {painel.quantidade > 0 && (
          <Link href={filtro(null)} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-lev-card px-4 py-2.5 shadow-sm ring-1 ring-zinc-200">
            <span className="min-w-0">
              <span className="block text-base font-medium text-zinc-900">{conf ? `Ver as compras da fatura de ${nomeDoMes}` : `Ver as compras de ${nomeDoMes}`}</span>
              <span className="block text-sm text-zinc-600">
                {painel.quantidade === 1 ? '1 compra' : `${painel.quantidade} compras`} · {formatarReais(painel.total)}
              </span>
            </span>
            <ChevronRight aria-hidden size={20} className="shrink-0 text-zinc-400" />
          </Link>
        )}
          </>
        )}

        {!resumo && (
          <Link href={`${rota}?mes=${mes}`} className="flex min-h-11 items-center gap-1 text-base font-semibold text-lev-destaque">
            <ChevronLeft aria-hidden size={18} />
            Voltar ao cartão
          </Link>
        )}

        {!resumo && (
        <section id="compras" aria-label="Compras do mês" className="scroll-mt-4 rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-medium text-zinc-900">{conf ? `Compras da fatura de ${nomeDoMes}` : `Compras de ${nomeDoMes}`}</h2>
            <div className="flex items-center gap-3">
              <p className="whitespace-nowrap text-xl font-medium text-zinc-900">{formatarReais(painel.total)}</p>
              {painel.grupos.length > 0 && <MenuCategorias grupos={painel.grupos} ativo={grupo} base={filtro(null)} />}
            </div>
          </div>
          {grupo && (
            <p className="mt-2 flex items-center gap-2 text-base text-zinc-700">
              Só em <strong className="text-zinc-900">{grupo}</strong>
              <Link href={filtro(null)} className="flex min-h-11 items-center rounded-full px-3 text-base font-semibold text-lev-destaque">
                Ver todas
              </Link>
            </p>
          )}


          {painel.maiores.length > 0 && (
            <details className="mt-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center text-base font-semibold text-lev-destaque [&::-webkit-details-marker]:hidden">Maiores compras</summary>
              <ol className="mb-1 flex flex-col gap-1.5">
                {painel.maiores.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3 text-base text-zinc-700">
                    <span className="truncate">{c.descricao}</span>
                    <span className="font-semibold text-zinc-900">{formatarReais(c.valor)}</span>
                  </li>
                ))}
              </ol>
            </details>
          )}

          {painel.porDia.length === 0 ? (
            <p className="mt-4 text-base text-zinc-600">Nenhuma compra no cartão neste mês{grupo ? ` em ${grupo}` : ''}.</p>
          ) : (
            <div className="mt-5 flex flex-col gap-3">
              {painel.porDia.map((d, i) => (
                // Cada dia é um bloco que abre e fecha. Abre só o dia mais recente; com filtro de categoria a lista é curta, então abre tudo.
                <details key={d.dia} open={i === 0 || grupo !== null} className="group overflow-hidden rounded-xl ring-1 ring-zinc-200">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 bg-zinc-50 px-3 py-2 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronRight aria-hidden size={18} className="shrink-0 text-lev-destaque transition-transform group-open:rotate-90" />
                      <h3 className="truncate text-base font-semibold text-zinc-900">{primeiraMaiuscula(formatarDia(d.dia))}</h3>
                      <span className="shrink-0 text-sm text-zinc-600">{d.compras.length === 1 ? '1 compra' : `${d.compras.length} compras`}</span>
                    </span>
                    <span className="shrink-0 text-base font-medium tabular-nums text-zinc-900">{formatarReais(d.subtotal)}</span>
                  </summary>
                  <ul className="divide-y divide-zinc-100 px-3">
                    {d.compras.map((c) => c.reservada ? (
                      // Escondida de quem lê: só hora, texto neutro e valor. Sem ícone, sem categoria e sem clique.
                      <li key={c.id} className="flex items-center gap-3 py-2.5">
                        <span className="min-w-0 flex-1 truncate text-base text-zinc-900">{c.hora && <span className="mr-2 text-sm tabular-nums text-zinc-600">{c.hora}</span>}{c.descricao}</span>
                        <span className={`shrink-0 text-base font-semibold ${c.valor < 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>
                          {c.estimada ? '≈ ' : ''}{c.valor < 0 ? `+ ${formatarReais(-c.valor)}` : formatarReais(c.valor)}
                        </span>
                      </li>
                    ) : (
                      <li key={c.id} className="flex items-center gap-3 py-2.5">
                        <IconeCategoria grupo={c.grupo} tamanho={36} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base text-zinc-900">{c.hora && <span className="mr-2 text-sm tabular-nums text-zinc-600">{c.hora}</span>}{c.descricao}</span>
                          {c.nota && <span className="block text-sm text-zinc-700">{c.nota}</span>}
                          <span className="flex flex-wrap items-center gap-x-2 text-sm text-zinc-600">
                            <EditorCategoria transacao={{ id: c.id, descricao: c.descricao, grupo: c.grupo, nota: c.nota, ocultaAte: c.ocultaAte }} grupos={grupos} />
                            {c.parcela && <span>parcela {c.parcela.atual} de {c.parcela.total}</span>}
                            {c.ocultaAte ? <span>Compra oculta não entra em projeto</span> : (<>
                              {!c.veiculo && <MarcarProjeto linha={{ id: c.id, descricao: c.descricao, projeto: c.projeto ?? null, parcelada: Boolean(c.parcela) }} opcoes={projetos} />}
                              {!c.projeto && <MarcarVeiculo linha={{ id: c.id, descricao: c.descricao, veiculo: c.veiculo ?? null, parcelada: Boolean(c.parcela) }} opcoes={veiculos} />}
                            </>)}
                            {contaDaSaida && c.valor > 0 && !c.parcela && !c.ocultaAte && (
                              <MarcarContaAPagar lancamento={{ id: c.id, descricao: c.descricao, valor: c.valor, dia: c.dia, tipo: 'cartao', grupo: c.grupo, sub: c.sub ?? null }} dados={contaDaSaida} grupos={grupos} />
                            )}
                            {c.estimada && <span>{c.estimada}, valor estimado</span>}
                            <SeloOculta ate={c.ocultaAte} />
                          </span>
                        </span>
                        <span className={`shrink-0 text-base font-semibold ${c.valor < 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>
                          {c.estimada ? '≈ ' : ''}{c.valor < 0 ? `+ ${formatarReais(-c.valor)}` : formatarReais(c.valor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          )}
        </section>
        )}

      </main>
    </>
  )
}
