import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { EditorCategoria } from '@/components/EditorCategoria'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { Painel } from '@/lib/financas/painel'
import type { Cartao } from '@/services/financas-repo'

type Props = { painel: Painel; cartoes: Cartao[]; mes: string; mesAtual: string; grupos?: string[] }

function diferenca(total: number, anterior: number): string | null {
  if (anterior <= 0) return null // categoria nova neste mês: não há com o que comparar
  const d = Math.round((total - anterior) * 100) / 100
  if (Math.abs(d) < 1) return null
  return d > 0 ? `${formatarReais(d)} a mais que no mês passado` : `${formatarReais(-d)} a menos que no mês passado`
}

// Só apresenta: recebe tudo pronto e não busca nada.
export function PainelMes({ painel, cartoes, mes, mesAtual, grupos = [] }: Props) {
  const { resumo, linhas, revisar, mesAnteriorTemDados } = painel
  const maior = Math.max(1, ...linhas.map((l) => l.total))
  const temTransferencia = resumo.veioDeOutraConta > 0 || resumo.foiParaOutraConta > 0
  const fatura = cartoes.reduce((s, c) => s + c.faturaAtual, 0)

  return (
    <>
      <CabecalhoAzul
        rotulo={resumo.sobrou >= 0 ? 'Sobrou no mês' : 'Faltou no mês'}
        valor={formatarReais(Math.abs(resumo.sobrou))}
        detalhes={[
          { rotulo: 'Entrou', valor: formatarReais(resumo.entrou), tom: 'bom' },
          { rotulo: 'Gastou', valor: formatarReais(resumo.gastou) },
        ]}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas' }}
      />

      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        {temTransferencia && (
          <p className="rounded-2xl bg-white px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
            Entre contas suas: veio {formatarReais(resumo.veioDeOutraConta)} e foi {formatarReais(resumo.foiParaOutraConta)}. Já
            está somado na sobra; sem isso, seria {formatarReais(resumo.sobrouSemTransferencias)}.
          </p>
        )}

        {cartoes.length > 0 && (
          <Link
            href={`/contas/cartao?mes=${mes}`}
            className="flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 shadow-sm ring-1 ring-zinc-200"
          >
            <span>
              <span className="block text-base text-zinc-600">Fatura atual do cartão</span>
              <span className="text-2xl font-semibold tabular-nums text-zinc-900">{formatarReais(fatura)}</span>
            </span>
            <span className="text-base font-semibold text-lev-azul">Ver compras ›</span>
          </Link>
        )}

        <section aria-label="Gastos por categoria" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
          <h2 className="text-xl font-medium text-zinc-900">Onde o dinheiro foi</h2>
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
        </section>

        {revisar.length > 0 && (
          <section aria-label="Para revisar" className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
            <h2 className="text-xl font-medium text-amber-950">Para revisar</h2>
            <p className="mt-1 text-base text-amber-950">O Lev não soube em que categoria colocar estes gastos.</p>
            <ul className="mt-3 flex flex-col gap-2">
              {revisar.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 text-base text-amber-950">
                  <span className="min-w-0">
                    <span className="block truncate">{r.descricao}</span>
                    <EditorCategoria transacao={{ id: r.id, descricao: r.descricao, grupo: 'Outros' }} grupos={grupos} rotulo="Dar uma categoria" />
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
