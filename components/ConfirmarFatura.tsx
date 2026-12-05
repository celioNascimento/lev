'use client'

import { confirmarFaturaAcao } from '@/app/contas/acoes'
import { botao, campo } from '@/components/camposForm'
import { useConfirmarFatura, type AcaoConfirmar } from '@/hooks/useConfirmarFatura'
import type { ItemConfirmacao } from '@/lib/financas/confirmar-fatura'
import { diaMes } from '@/lib/financas/fatura'
import { cotacaoPelaFatura } from '@/lib/financas/moeda'
import { formatarReais } from '@/lib/financas/formatar'
import { deslocarMes, rotuloMes } from '@/lib/financas/periodo'

type Props = {
  contaId: string
  mes: string // mês do vencimento da fatura que fechou
  fechamento: string // AAAA-MM-DD
  somaFatura: number
  itens: ItemConfirmacao[]
  acao?: AcaoConfirmar
}

const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0].toLowerCase()

// Aparece quando a fatura fechou e o total do app ainda não foi informado. A pessoa tica as compras que estão na
// fatura do app, digita o total e confirma. Desmarcada = vai para a próxima fatura. Nada grava antes de confirmar.
export function ConfirmarFatura({ contaId, mes, fechamento, somaFatura, itens, acao = confirmarFaturaAcao }: Props) {
  const f = useConfirmarFatura({ contaId, mes, fechamento, somaFatura, itens, acao })
  const proxima = nomeDoMes(deslocarMes(mes, 1))
  const { soma, diferenca, situacao } = f.resumo
  const pelaFatura = cotacaoPelaFatura(itens.filter((i) => f.marcadas.has(i.id)), situacao === 'confere' ? 0 : diferenca)
  const dolar = (valor: number, moeda: string) => `${moeda === 'USD' ? 'US$' : moeda} ${valor.toFixed(2).replace('.', ',')}`

  return (
    <section id="confirmar" aria-label="Confirmar a fatura que fechou" className="scroll-mt-4 rounded-2xl bg-lev-card p-5 shadow-sm ring-2 ring-lev-ouro/60">
      <h2 className="text-xl font-medium text-zinc-900">Confirme a fatura de {nomeDoMes(mes)}</h2>
      <p className="mt-1 text-base text-zinc-700">
        Ela fechou em {diaMes(fechamento)}. Digite o total que o app do cartão mostra e marque as compras que estão nessa fatura. As desmarcadas vão para a fatura de {proxima}.
      </p>

      <form onSubmit={(e) => { e.preventDefault(); void f.confirmar() }} className="mt-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-base text-zinc-800">
            Total no app
            <input inputMode="decimal" value={f.total} onChange={(e) => f.setTotal(e.target.value)} placeholder="Ex.: 1.234,56" className={campo} />
          </label>
          <label className="block text-base text-zinc-800">
            Fechou em
            <input type="date" value={f.dia} onChange={(e) => f.setDia(e.target.value)} className={campo} />
          </label>
        </div>

        <h3 className="mt-5 text-base font-semibold text-zinc-900">Compras perto do fechamento</h3>
        {itens.length === 0 ? (
          <p className="mt-1 text-base text-zinc-600">Nenhuma compra perto do fechamento. Basta confirmar o total.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {itens.map((i) => (
              <li key={i.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2.5">
                  <input type="checkbox" checked={f.marcadas.has(i.id)} onChange={() => f.alternar(i.id)} className="size-5 shrink-0 accent-lev-azul" />
                  <span className="min-w-0 flex-1 truncate text-base text-zinc-900">
                    {diaMes(i.dia)}{i.hora ? ` ${i.hora}` : ''} · {i.descricao}
                    {i.estimativa && <span className="text-zinc-600"> ({dolar(i.estimativa.original, i.estimativa.moeda)})</span>}
                  </span>
                  <span className={`shrink-0 whitespace-nowrap text-base font-semibold tabular-nums ${i.valor < 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>
                    {i.estimativa ? (i.estimativa.cotacao === null ? 'sem cotação' : `≈ ${formatarReais(i.valor < 0 ? -i.valor : i.valor)}`) : i.valor < 0 ? `+ ${formatarReais(-i.valor)}` : formatarReais(i.valor)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}

        <dl className="mt-3 flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-3 text-base">
          <dt className="text-zinc-700">Soma da fatura no Levia</dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums text-zinc-900">{formatarReais(soma)}</dd>
        </dl>
        <p role="status" className={`mt-1 text-base ${situacao === 'confere' ? 'font-medium text-lev-verde' : 'text-zinc-700'}`}>
          {situacao === 'sem_total' && 'Digite o total do app para comparar.'}
          {situacao === 'confere' && 'Confere com o app.'}
          {situacao === 'falta' && diferenca !== null && `Faltam ${formatarReais(diferenca)} para chegar ao total do app. Pode ser compra que o banco ainda não enviou ou valor provisório; o total do app é o que vale.`}
          {situacao === 'sobra' && diferenca !== null && `Sobram ${formatarReais(-diferenca)}. Desmarque compras que ficaram na fatura de ${proxima}.`}
        </p>

        {pelaFatura && (
          <p className="mt-1 text-base text-zinc-700">
            {pelaFatura.descricao}: {dolar(pelaFatura.original, pelaFatura.moeda)} = {formatarReais(pelaFatura.reais)} (cotação {pelaFatura.cotacao.toFixed(2).replace('.', ',')}, pela fatura). É o valor que o app do cartão cobra.
          </p>
        )}

        {f.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{f.erro}</p>}
        <button type="submit" disabled={f.enviando} className={`mt-3 ${botao}`}>{f.enviando ? 'Salvando…' : 'Confirmar fatura'}</button>
      </form>
    </section>
  )
}
