import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { ListaParcelas } from '@/components/ListaParcelas'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import { limiteFuturo, type Previsao } from '@/lib/financas/previsao'

type Props = { previsao: Previsao; mes: string; mesAtual: string }

const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0]

// Mês futuro: uma estimativa, não um extrato. Só apresenta o que a lib de previsão calculou.
export function PainelPrevisao({ previsao, mes, mesAtual }: Props) {
  const { parcelas, porGrupo, renda, sobraPrevista, gastoPrevisto, totalParcelas, totalReais, totalMedia, mesesNaMedia } = previsao
  const maior = Math.max(1, ...porGrupo.map((g) => g.total))
  const base = mesesNaMedia.map((m) => nomeDoMes(m).slice(0, 3)).join(', ')

  return (
    <>
      <CabecalhoAzul
        rotulo={sobraPrevista === null ? `Previsão de gastos em ${nomeDoMes(mes)}` : sobraPrevista >= 0 ? 'Previsão: deve sobrar' : 'Previsão: deve faltar'}
        valor={formatarReais(sobraPrevista === null ? gastoPrevisto : Math.abs(sobraPrevista))}
        detalhes={
          renda === null
            ? [
                ...(totalReais > 0 ? [{ rotulo: 'Já comprado no cartão', valor: formatarReais(totalReais) }] : []),
                { rotulo: 'Parcelas', valor: formatarReais(totalParcelas) },
                { rotulo: 'Média das categorias', valor: formatarReais(totalMedia) },
              ]
            : [{ rotulo: 'Renda da casa', valor: formatarReais(renda), tom: 'bom' }, { rotulo: 'Gasto previsto', valor: formatarReais(gastoPrevisto) }]
        }
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas', limite: limiteFuturo(mesAtual) }}
      />

      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
          {mesesNaMedia.length > 0
            ? `Estimativa: ${totalReais > 0 ? 'compras do cartão que já foram feitas para esta fatura, mais ' : ''}parcelas que já estão lançadas somadas ao que falta da média dos últimos ${mesesNaMedia.length === 1 ? 'mês' : `${mesesNaMedia.length} meses`} fechados (${base}), sem contar nada duas vezes. Compras grandes pontuais podem pesar na média.`
            : `Ainda não há um mês fechado para calcular a média. Por enquanto, a previsão mostra só ${totalReais > 0 ? 'o que já foi comprado no cartão e ' : ''}as parcelas já lançadas.`}
        </p>

        {renda === null && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-base text-amber-950 ring-1 ring-amber-200">
            Informe a renda da casa para ver quanto deve sobrar.{' '}
            <Link href="/contas/saude" className="font-semibold underline">
              Informar renda
            </Link>
          </p>
        )}

        <section aria-label="Gastos previstos por categoria" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
          <h2 className="text-xl font-medium text-zinc-900">Onde o dinheiro deve ir</h2>
          {porGrupo.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Sem dados para prever este mês.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-zinc-100">
              {porGrupo.map((g) => (
                <li key={g.grupo} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-base text-zinc-900">{g.grupo}</span>
                    <span className="whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(g.total)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100">
                    <div className="h-1.5 rounded-full bg-lev-azul" style={{ width: `${Math.max(3, (g.total / maior) * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-sm text-zinc-600">
                    {g.parcelas > 0 && `${formatarReais(g.parcelas)} em parcelas`}
                    {g.parcelas > 0 && g.media > 0 && ' + '}
                    {g.media > 0 && `${formatarReais(g.media)} de média`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <ListaParcelas parcelas={parcelas} total={totalParcelas} mes={mes} />
      </main>
    </>
  )
}
