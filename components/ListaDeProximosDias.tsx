'use client'

import { useState } from 'react'
import { ListaDeCards } from '@/components/ListaDeCards'
import { agruparAtencao, LIMITE_DA_HOME, type ItemAtencao } from '@/lib/home/atencao'

// O bloco "Próximos dias": o que vem nos próximos 7 dias e ainda não é urgente (o urgente fica na faixa do topo).
// Os itens já vêm do servidor; aqui só se desenha, mostrando os primeiros e deixando "Ver tudo".
export function ListaDeProximosDias({ itens, hoje }: { itens: ItemAtencao[]; hoje: string }) {
  const [todos, setTodos] = useState(false)
  const { secoes, total, escondidos } = agruparAtencao(itens, hoje, todos ? Infinity : LIMITE_DA_HOME, 'Próximos dias')

  if (total === 0) {
    return (
      <section aria-label="Próximos dias" className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
        <h2 className="text-sm font-medium text-zinc-500">Próximos dias</h2>
        <p className="mt-2 text-base font-medium text-zinc-900">Nada marcado</p>
        <p className="text-sm text-zinc-600">Nenhum compromisso, conta ou tarefa nos próximos 7 dias.</p>
      </section>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <ListaDeCards secoes={secoes} />
      {(escondidos > 0 || todos) && (
        <button type="button" onClick={() => setTodos((v) => !v)} aria-expanded={todos} className="min-h-12 rounded-2xl px-4 text-base font-medium text-lev-destaque hover:bg-zinc-50">
          {todos ? 'Ver menos' : `Ver tudo (mais ${escondidos})`}
        </button>
      )}
    </div>
  )
}
