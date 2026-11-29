'use client'

import { useRecarregarEnquanto } from '@/hooks/useRecarregarEnquanto'
import type { ConexaoParaTela } from '@/lib/financas/conexoes'

type Props = { conexoes: ConexaoParaTela[] }

const cor = { carregando: 'text-zinc-600', pronto: 'text-lev-verde', reconectar: 'text-red-800', vencida: 'text-red-800' } as const

// Bancos conectados e em que pé está cada um. Enquanto algum carrega, a tela se atualiza sozinha.
export function ListaConexoes({ conexoes }: Props) {
  useRecarregarEnquanto(conexoes.some((c) => c.estado === 'carregando'))
  if (conexoes.length === 0) return null
  return (
    <ul className="mb-3 divide-y divide-zinc-100">
      {conexoes.map((c) => (
        <li key={c.id} className="py-3">
          <p className="break-words text-base text-zinc-900">{c.titulo}</p>
          <p role={c.estado === 'carregando' ? 'status' : undefined} className={`text-sm ${cor[c.estado]}`}>{c.texto}</p>
        </li>
      ))}
    </ul>
  )
}
