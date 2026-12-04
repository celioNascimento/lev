'use client'

import { Check, Trash2 } from 'lucide-react'
import { ACOES_COMPRAS, useCompras, type AcoesCompras } from '@/hooks/useCompras'
import { agruparPorLoja, jaComprados, lojasUsadas, podeMexerNaLista, type ItemCompra, type PapelQuadro } from '@/lib/quadro/compras'

type Props = { itens: ItemCompra[]; papel: PapelQuadro; acoes?: AcoesCompras }

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'

// A lista de compras da casa: o que falta, agrupado por loja, e o que já foi comprado (para desfazer um toque sem querer).
// O tablet da parede (papel "quadro") só vê a lista; quem pode mexer vê o formulário e os botões.
export function QuadroCompras({ itens, papel, acoes = ACOES_COMPRAS }: Props) {
  const c = useCompras(acoes)
  const pode = podeMexerNaLista(papel)
  const grupos = agruparPorLoja(itens)
  const comprados = jaComprados(itens)
  const lojas = lojasUsadas(itens)

  return (
    <div className="flex flex-col gap-4">
      {pode && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void c.adicionar()
          }}
          className="flex flex-col gap-2 rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200"
        >
          <label className="sr-only" htmlFor="compra-nome">O que falta comprar</label>
          <input id="compra-nome" value={c.nome} onChange={(e) => c.setNome(e.target.value)} placeholder="O que falta comprar?" maxLength={80} autoComplete="off" className={campo} />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="sr-only" htmlFor="compra-loja">Loja</label>
              <input id="compra-loja" value={c.loja} onChange={(e) => c.setLoja(e.target.value)} placeholder="Loja (opcional)" list="compra-lojas" maxLength={40} autoComplete="off" className={campo} />
              <datalist id="compra-lojas">
                {lojas.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="sr-only" htmlFor="compra-qtd">Quantidade</label>
              <input id="compra-qtd" value={c.quantidade} onChange={(e) => c.setQuantidade(e.target.value)} placeholder="Quanto? (opcional)" maxLength={30} autoComplete="off" className={campo} />
            </div>
          </div>
          {c.erro && (
            <p role="alert" className="text-sm text-lev-vermelho">
              {c.erro}
            </p>
          )}
          <button type="submit" disabled={c.ocupado || !c.nome.trim()} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-50">
            {c.ocupado ? 'Salvando…' : 'Adicionar à lista'}
          </button>
        </form>
      )}

      {!pode && c.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {c.erro}
        </p>
      )}

      {grupos.length === 0 ? (
        <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">A lista está vazia. {pode ? 'Quando faltar algo em casa, é só somar aqui.' : 'Quando alguém somar algo, aparece aqui.'}</p>
      ) : (
        grupos.map((g) => (
          <section key={g.loja ?? '__sem_loja'} aria-label={g.loja ?? 'Sem loja'} className="rounded-2xl bg-lev-card ring-1 ring-zinc-200">
            <h2 className="px-4 pt-3 text-sm font-medium text-zinc-600">{g.loja ?? 'Sem loja definida'}</h2>
            <ul className="divide-y divide-zinc-100">
              {g.itens.map((i) => (
                <LinhaCompra key={i.id} item={i} pode={pode} ocupado={c.ocupado} aoMarcar={() => c.marcar(i.id, true)} aoApagar={() => c.apagar(i.id)} />
              ))}
            </ul>
          </section>
        ))
      )}

      {comprados.length > 0 && (
        <section aria-label="Já comprados" className="rounded-2xl bg-lev-card ring-1 ring-zinc-200">
          <div className="flex items-center justify-between px-4 pt-3">
            <h2 className="text-sm font-medium text-zinc-600">Já comprados</h2>
            {pode && (
              <button type="button" disabled={c.ocupado} onClick={() => void c.limpar()} className="min-h-11 px-1 text-sm font-medium text-lev-destaque disabled:opacity-50">
                Limpar comprados
              </button>
            )}
          </div>
          <ul className="divide-y divide-zinc-100">
            {comprados.map((i) => (
              <LinhaCompra key={i.id} item={i} pode={pode} ocupado={c.ocupado} aoMarcar={() => c.marcar(i.id, false)} aoApagar={() => c.apagar(i.id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function LinhaCompra({ item, pode, ocupado, aoMarcar, aoApagar }: { item: ItemCompra; pode: boolean; ocupado: boolean; aoMarcar: () => void; aoApagar: () => void }) {
  const texto = (
    <span className="min-w-0 flex-1 text-left">
      <span className={`block truncate text-base ${item.comprado ? 'text-zinc-500 line-through' : 'text-zinc-900'}`}>{item.nome}</span>
      {item.quantidade && <span className="block truncate text-sm text-zinc-600">{item.quantidade}</span>}
    </span>
  )
  const caixa = (
    <span aria-hidden className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${item.comprado ? 'border-lev-verde bg-lev-verde text-white' : 'border-zinc-400'}`}>
      {item.comprado && <Check size={16} />}
    </span>
  )

  if (!pode) {
    return (
      <li className="flex min-h-14 items-center gap-3 px-4 py-2">
        {caixa}
        {texto}
      </li>
    )
  }
  return (
    <li className="flex min-h-14 items-center gap-1 pl-4 pr-1">
      <button type="button" role="checkbox" aria-checked={item.comprado} disabled={ocupado} onClick={aoMarcar} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60">
        {caixa}
        {texto}
      </button>
      <button type="button" aria-label={`Apagar ${item.nome}`} disabled={ocupado} onClick={aoApagar} className="flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 disabled:opacity-50">
        <Trash2 aria-hidden size={20} />
      </button>
    </li>
  )
}
