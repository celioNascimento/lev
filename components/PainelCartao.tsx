import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { CardFaturaExata } from '@/components/CardFaturaExata'
import { EditorCategoria } from '@/components/EditorCategoria'
import { MenuCategorias } from '@/components/MenuCategorias'
import type { PainelCartao as Dados } from '@/lib/financas/cartao'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { formatarDia, formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import { limiteFuturo } from '@/lib/financas/previsao'
import type { Cartao } from '@/services/financas-repo'

// A fatura do mês (mês do vencimento), conferida com o total digitado do app. Sem ela, a tela mostra só as compras.
export type FaturaDoMes = {
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
}
type Props = { painel: Dados; cartoes: Cartao[]; mes: string; mesAtual: string; grupo: string | null; grupos?: string[]; fatura?: FaturaDoMes | null }

export function PainelCartao({ painel, cartoes, mes, mesAtual, grupo, grupos = [], fatura: faturaDoMes = null }: Props) {
  const conf = faturaDoMes?.conferencia ?? null
  const nomeDoMes = rotuloMes(mes).split(' de ')[0]
  const fatura = conf ? (conf.totalApp ?? conf.soma) : cartoes.reduce((s, c) => s + c.faturaAtual, 0)
  const limite = cartoes.reduce((s, c) => s + (c.limite ?? 0), 0)
  const disponivel = cartoes.reduce((s, c) => s + (c.limiteDisponivel ?? 0), 0)
  const temLimite = limite > 0
  const usado = limite - disponivel
  const alemDaFatura = Math.round((usado - fatura) * 100) / 100
  const filtro = (g: string | null) => `/contas/cartao?mes=${mes}${g ? `&grupo=${encodeURIComponent(g)}` : ''}`

  return (
    <>
      <CabecalhoAzul
        rotulo={conf ? (conf.totalApp === null ? `Fatura de ${nomeDoMes}, lida pelo Lev` : `Fatura de ${nomeDoMes}`) : 'Fatura atual do cartão'}
        valor={formatarReais(fatura)}
        detalhes={temLimite ? [{ rotulo: 'Limite usado', valor: formatarReais(usado) }, { rotulo: 'Disponível', valor: formatarReais(disponivel), tom: 'bom' }] : []}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas/cartao', limite: limiteFuturo(mesAtual), consulta: grupo ? `grupo=${encodeURIComponent(grupo)}` : undefined }}
      >
        {temLimite && (
          <div
            role="img"
            aria-label={`${Math.round((usado / limite) * 100)}% do limite usado`}
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15"
          >
            <div className="h-1.5 rounded-full bg-lev-ouro" style={{ width: `${Math.min(100, (usado / limite) * 100)}%` }} />
          </div>
        )}
      </CabecalhoAzul>

      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        {faturaDoMes && <CardFaturaExata conferencia={faturaDoMes.conferencia} contaId={faturaDoMes.contaId} digitada={faturaDoMes.digitada} sugestaoPluggy={faturaDoMes.sugestaoPluggy} />}

        {(painel.parcelasFuturas > 0 || (temLimite && alemDaFatura >= 50)) && (
          <section aria-label="Parcelas e compras futuras" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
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

        <section aria-label="Compras do mês" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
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
              <Link href={filtro(null)} className="flex min-h-11 items-center rounded-full px-3 text-base font-semibold text-lev-azul">
                Ver todas
              </Link>
            </p>
          )}


          {painel.maiores.length > 0 && (
            <div className="mt-5">
              <h3 className="text-base font-semibold text-zinc-900">Maiores compras</h3>
              <ol className="mt-2 flex flex-col gap-1.5">
                {painel.maiores.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3 text-base text-zinc-700">
                    <span className="truncate">{c.descricao}</span>
                    <span className="font-semibold text-zinc-900">{formatarReais(c.valor)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {painel.porDia.length === 0 ? (
            <p className="mt-4 text-base text-zinc-600">Nenhuma compra no cartão neste mês{grupo ? ` em ${grupo}` : ''}.</p>
          ) : (
            <div className="mt-5 flex flex-col gap-5">
              {painel.porDia.map((d) => (
                <div key={d.dia}>
                  <div className="flex items-baseline justify-between border-b border-lev-ouro/50 pb-1">
                    <h3 className="text-base font-semibold text-zinc-900">{primeiraMaiuscula(formatarDia(d.dia))}</h3>
                    <span className="text-sm text-zinc-600">{formatarReais(d.subtotal)}</span>
                  </div>
                  <ul className="divide-y divide-zinc-100">
                    {d.compras.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
                          {c.nota && <span className="block text-sm text-zinc-700">{c.nota}</span>}
                          <span className="flex flex-wrap items-center gap-x-2 text-sm text-zinc-600">
                            <EditorCategoria transacao={{ id: c.id, descricao: c.descricao, grupo: c.grupo, nota: c.nota }} grupos={grupos} />
                            {c.parcela && <span>parcela {c.parcela.atual} de {c.parcela.total}</span>}
                          </span>
                        </span>
                        <span className={`shrink-0 text-base font-semibold ${c.valor < 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>
                          {c.valor < 0 ? `+ ${formatarReais(-c.valor)}` : formatarReais(c.valor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  )
}
