'use client'

import { Copy, Search, Star } from 'lucide-react'
import { useState } from 'react'
import { campo } from './cofre-estilos'
import { filtrarItens, ordenarItens } from '@/lib/cofre/busca'
import { CATEGORIAS, type ItemAberto } from '@/lib/cofre/tipos'

// `familiaId`: com ele, os itens da Família ganham uma etiqueta (útil em "Tudo", onde Meu e Família aparecem juntos).
type Props = { itens: ItemAberto[]; abrir: (id: string) => void; copiarSenha: (item: ItemAberto) => void; copiado: string | null; familiaId?: string | null }

// A lista do cofre: busca por nome, site, usuário ou categoria (nunca pela senha) e atalho para copiar a senha sem abrir o item.
export function ListaCofre({ itens, abrir, copiarSenha, copiado, familiaId = null }: Props) {
  const [consulta, setConsulta] = useState('')
  const [categoria, setCategoria] = useState('')
  const visiveis = ordenarItens(filtrarItens(itens, consulta, categoria))

  return (
    <div className="flex flex-col gap-3">
      {itens.length > 0 && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search aria-hidden size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input type="search" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Buscar" aria-label="Buscar no cofre" autoComplete="off" autoCapitalize="none" spellCheck={false} className={`${campo} pl-10`} />
          </div>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Filtrar por categoria" className={`${campo} w-auto max-w-36`}>
            <option value="">Todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}
      {itens.length === 0 ? (
        <p className="rounded-2xl bg-lev-card p-5 text-base text-zinc-600 ring-1 ring-zinc-200">Nada guardado aqui ainda. Toque em “Novo item” para guardar a primeira senha.</p>
      ) : visiveis.length === 0 ? (
        <p className="text-base text-zinc-600">Nada encontrado.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visiveis.map((i) => {
            const c = i.conteudo
            return (
              <li key={i.id} className="flex items-center gap-1 rounded-2xl bg-lev-card pl-4 shadow-sm ring-1 ring-zinc-200">
                <button type="button" onClick={() => abrir(i.id)} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2 text-left">
                  <span className="flex items-center gap-1.5 text-base font-medium text-zinc-900">
                    {c.favorito && <Star aria-label="Favorito" size={14} className="shrink-0 fill-lev-ouro text-lev-ouro" />}
                    <span className="truncate">{c.titulo}</span>
                    {familiaId && i.casaId === familiaId ? <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">Família</span> : null}
                  </span>
                  <span className="truncate text-sm text-zinc-600">{c.tipo === 'nota' ? 'Nota segura' : c.usuario || c.site || 'Sem usuário'}</span>
                </button>
                {c.tipo === 'senha' && (
                  <button type="button" onClick={() => copiarSenha(i)} aria-label={`Copiar a senha de ${c.titulo}`} className="mr-1 flex size-12 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                    {copiado === `senha-${i.id}` ? <span className="text-xs font-medium text-lev-destaque">Copiada</span> : <Copy aria-hidden size={20} />}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
