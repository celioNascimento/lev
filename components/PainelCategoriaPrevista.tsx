import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { diaMes } from '@/lib/financas/fatura'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import { limiteFuturo } from '@/lib/financas/previsao'
import type { OrigemPrevista } from '@/lib/financas/previsao-categoria'

type Props = { origem: OrigemPrevista; mesAtual: string }

const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0]

// Mês futuro, uma categoria: de onde vem o valor previsto (parcelas, compras já feitas no cartão e média). Só apresenta.
export function PainelCategoriaPrevista({ origem, mesAtual }: Props) {
  const { mes, grupo, total, parcelas, totalParcelas, comprasFeitas, totalComprasFeitas, mediaConta, mediaCartao, mesesNaMedia } = origem
  const media = Math.round((mediaConta + mediaCartao) * 100) / 100
  const base = mesesNaMedia.map((m) => nomeDoMes(m).slice(0, 3)).join(', ')
  const card = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'
  return (
    <>
      <CabecalhoModulo
        rotulo={`Previsto em ${grupo}`}
        valor={formatarReais(total)}
        detalhes={[
          { rotulo: 'Parcelas', valor: formatarReais(totalParcelas) },
          { rotulo: 'Já comprado', valor: formatarReais(totalComprasFeitas) },
          { rotulo: 'Média', valor: formatarReais(media) },
        ]}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas/categoria', limite: limiteFuturo(mesAtual), consulta: `grupo=${encodeURIComponent(grupo)}` }}
        voltar={{ href: `/contas?mes=${mes}`, rotulo: 'Mês' }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        {total === 0 && (
          <section className={card}>
            <p className="text-base text-zinc-600">Nada previsto nesta categoria para {nomeDoMes(mes)}.</p>
          </section>
        )}

        {parcelas.length > 0 && (
          <section aria-label="Parcelas que chegam" className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-medium text-zinc-900">Parcelas que chegam</h2>
              <p className="text-xl font-medium tabular-nums text-zinc-900">{formatarReais(totalParcelas)}</p>
            </div>
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
              {parcelas.map((p, i) => (
                <li key={`${p.descricao}-${i}`} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-base text-zinc-900">{p.descricao}</span>
                    <span className="block text-sm text-zinc-600">parcela {p.atual}/{p.total}</span>
                  </span>
                  <span className="whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(p.valor)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {comprasFeitas.length > 0 && (
          <section aria-label="Compras já feitas no cartão" className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-medium text-zinc-900">Já comprado no cartão</h2>
              <p className="text-xl font-medium tabular-nums text-zinc-900">{formatarReais(totalComprasFeitas)}</p>
            </div>
            <p className="mt-1 text-sm text-zinc-600">Compras que já estão na fatura deste mês.</p>
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
              {comprasFeitas.map((c) => (
                <li key={c.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
                    <span className="block text-sm text-zinc-600">
                      {diaMes(c.dia)}
                      {c.parcela && ` · parcela ${c.parcela.atual}/${c.parcela.total}`}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {media > 0 && (
          <section aria-label="Estimativa pela média" className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-medium text-zinc-900">Estimativa pela média</h2>
              <p className="text-xl font-medium tabular-nums text-zinc-900">{formatarReais(media)}</p>
            </div>
            <dl className="mt-3 flex flex-col gap-1 text-base">
              {mediaConta > 0 && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-zinc-700">Deve sair da conta</dt>
                  <dd className="font-semibold tabular-nums text-zinc-900">{formatarReais(mediaConta)}</dd>
                </div>
              )}
              {mediaCartao > 0 && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-zinc-700">Deve entrar na fatura</dt>
                  <dd className="font-semibold tabular-nums text-zinc-900">{formatarReais(mediaCartao)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-2 text-sm text-zinc-600">
              Média do que não é parcela nos últimos {mesesNaMedia.length === 1 ? 'mês' : `${mesesNaMedia.length} meses`} fechados ({base}), já descontado o que foi comprado no cartão.
            </p>
          </section>
        )}
      </main>
    </>
  )
}
