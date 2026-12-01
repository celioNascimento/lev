'use client'

import { useCategoriaInvestimento } from '@/hooks/useCategoriaInvestimento'

// Botão pequeno em cada aplicação: dar, trocar ou tirar a categoria. Pode aplicar a mesma às outras do mesmo tipo sem categoria.
export function CategoriaDaAplicacao({ id, categoria, outrasDoMesmoTipo, sugestoes }: { id: string; categoria: string | null; outrasDoMesmoTipo: string[]; sugestoes: string[] }) {
  const c = useCategoriaInvestimento(categoria, id, outrasDoMesmoTipo)
  const lista = `categorias-${id}`

  if (!c.aberto) {
    return (
      <button type="button" onClick={c.abrir} className="mt-1 text-sm font-semibold text-lev-destaque">
        {categoria ? `Categoria: ${categoria}` : 'Dar categoria'}
      </button>
    )
  }
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        c.salvar()
      }}
    >
      <label className="text-sm text-zinc-700" htmlFor={`cat-${id}`}>
        Nome da categoria
      </label>
      <input
        id={`cat-${id}`}
        list={lista}
        value={c.nome}
        onChange={(e) => c.setNome(e.target.value)}
        maxLength={40}
        placeholder="Ex.: Reserva"
        className="rounded-xl border border-zinc-300 px-3 py-2.5 text-base text-zinc-900"
      />
      <datalist id={lista}>
        {sugestoes.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {outrasDoMesmoTipo.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" checked={c.paraTodas} onChange={(e) => c.setParaTodas(e.target.checked)} />
          Dar a mesma às outras {outrasDoMesmoTipo.length} do mesmo tipo sem categoria
        </label>
      )}
      {c.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {c.erro}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={c.pendente} className="rounded-full bg-lev-azul px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          Salvar
        </button>
        {categoria && (
          <button type="button" onClick={c.tirar} disabled={c.pendente} className="rounded-full bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-700">
            Tirar categoria
          </button>
        )}
        <button type="button" onClick={c.fechar} className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-600">
          Cancelar
        </button>
      </div>
    </form>
  )
}
