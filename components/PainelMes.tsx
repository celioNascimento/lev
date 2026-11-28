import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import Link from 'next/link'
import { CartoesSaldoFatura } from '@/components/CartoesSaldoFatura'
import { EditorCategoria } from '@/components/EditorCategoria'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { descreverConfig, type ConfigFatura } from '@/lib/financas/fatura'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { Painel } from '@/lib/financas/painel'
import { limiteFuturo } from '@/lib/financas/previsao'
import type { Cartao, ContaCorrente } from '@/services/financas-repo'

// Como o cartão entra no mês: no mês da compra, ou no mês em que a fatura sai da conta (escolhido em Configurações).
export type Visao = 'compra' | 'caixa'

type Props = {
  painel: Painel
  cartoes: Cartao[]
  contas?: ContaCorrente[]
  mes: string
  mesAtual: string
  hoje?: string // AAAA-MM-DD, para o "atualizado hoje às ..."
  visao?: Visao
  configFatura?: ConfigFatura
  proximoVencimento?: string // AAAA-MM-DD
  grupos?: string[]
}

function diferenca(total: number, anterior: number): string | null {
  if (anterior <= 0) return null // categoria nova neste mês: não há com o que comparar
  const d = Math.round((total - anterior) * 100) / 100
  if (Math.abs(d) < 1) return null
  return d > 0 ? `${formatarReais(d)} a mais que no mês passado` : `${formatarReais(-d)} a menos que no mês passado`
}

// Só apresenta: recebe tudo pronto e não busca nada.
export function PainelMes({ painel, cartoes, contas = [], mes, mesAtual, hoje = '', visao = 'compra', configFatura, proximoVencimento, grupos = [] }: Props) {
  const { resumo, linhas, revisar, mesAnteriorTemDados } = painel
  const maior = Math.max(1, ...linhas.map((l) => l.total))
  const temTransferencia = resumo.veioDeOutraConta > 0 || resumo.foiParaOutraConta > 0

  return (
    <>
      <CabecalhoAzul
        rotulo={resumo.sobrou >= 0 ? 'Sobrou no mês' : 'Faltou no mês'}
        valor={formatarReais(Math.abs(resumo.sobrou))}
        detalhes={[
          { rotulo: 'Entrou', valor: formatarReais(resumo.entrou), tom: 'bom' },
          { rotulo: visao === 'caixa' ? 'Saiu da conta' : 'Gastou', valor: formatarReais(resumo.gastou) },
        ]}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas', limite: limiteFuturo(mesAtual) }}
      />

      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        {visao === 'caixa' && (
          <p className="rounded-2xl bg-white px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
            Pelo caixa: as compras do cartão contam no mês em que a fatura vence, que é quando o dinheiro sai da conta.
            {configFatura && ` ${descreverConfig(configFatura)}`}{' '}
            <Link href="/contas/configuracoes" className="font-semibold text-lev-azul underline">
              Ajustar
            </Link>
          </p>
        )}

        {temTransferencia && (
          <p className="rounded-2xl bg-white px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
            Entre contas suas: veio {formatarReais(resumo.veioDeOutraConta)} e foi {formatarReais(resumo.foiParaOutraConta)}. Já
            está somado na sobra; sem isso, seria {formatarReais(resumo.sobrouSemTransferencias)}.
          </p>
        )}

        <CartoesSaldoFatura contas={contas} cartoes={cartoes} mes={mes} hoje={hoje} vencimento={proximoVencimento} />

        <SecaoRecolhivel titulo="Onde o dinheiro foi" rotulo="Gastos por categoria">
          {linhas.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhum gasto registrado neste mês.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
              {linhas.map((l) => {
                const dif = mesAnteriorTemDados ? diferenca(l.total, l.anterior) : null
                return (
                  <li key={l.grupo} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-base text-zinc-900">
                        {l.grupo} <span className="text-sm text-zinc-500">{formatarPct((l.total / Math.max(1, resumo.gastou)) * 100)}</span>
                      </span>
                      <span className="text-base font-semibold text-zinc-900">{formatarReais(l.total)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100">
                      <div className="h-1.5 rounded-full bg-lev-azul" style={{ width: `${Math.max(3, (l.total / maior) * 100)}%` }} />
                    </div>
                    {dif && <p className="mt-1 text-sm text-zinc-600">{dif}</p>}
                  </li>
                )
              })}
            </ul>
          )}
        </SecaoRecolhivel>

        {revisar.length > 0 && (
          <section aria-label="Para revisar" className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
            <h2 className="text-xl font-medium text-amber-950">Para revisar</h2>
            <p className="mt-1 text-base text-amber-950">O Lev não soube em que categoria colocar estes gastos.</p>
            <ul className="mt-3 flex flex-col gap-2">
              {revisar.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 text-base text-amber-950">
                  <span className="min-w-0">
                    <span className="block truncate">{r.descricao}</span>
                    {r.nota && <span className="block text-sm">{r.nota}</span>}
                    <EditorCategoria transacao={{ id: r.id, descricao: r.descricao, grupo: 'Outros', nota: r.nota }} grupos={grupos} rotulo="Dar uma categoria" />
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
