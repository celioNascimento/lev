'use client'

import { useState } from 'react'
import { marcarComTagAcao, tirarDaTagAcao } from '@/app/contas/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { formatarDia, formatarReais } from '@/lib/financas/formatar'
import type { CompraDaTag } from '@/lib/financas/tags'

type Resposta = { ok: true } | { ok: false; erro: string }
type Acao = (d: { tagId: string; transacaoIds: string[] }) => Promise<Resposta>

const linha = 'flex items-start justify-between gap-3 py-3'

// As compras que o Levia sugere para a tag (as do período), todas marcadas: desmarque as que não eram e confirme.
export function SugestoesDaTag({ tagId, compras, acao = marcarComTagAcao }: { tagId: string; compras: CompraDaTag[]; acao?: Acao }) {
  const [marcadas, setMarcadas] = useState<Set<string>>(() => new Set(compras.map((c) => c.id)))
  const { enviando, erro, enviar } = useEnvioSaude(acao)
  const alternar = (id: string) => setMarcadas((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const soma = compras.filter((c) => marcadas.has(c.id)).reduce((s, c) => s + c.valor, 0)
  return (
    <>
      <ul className="mt-2 divide-y divide-zinc-100">
        {compras.map((c) => (
          <li key={c.id}>
            <label className={`${linha} min-h-12 cursor-pointer`}>
              <input type="checkbox" checked={marcadas.has(c.id)} onChange={() => alternar(c.id)} className="mt-1 size-5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
                <span className="block text-sm text-zinc-600">{formatarDia(c.dia)} · {c.grupo}</span>
              </span>
              <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
            </label>
          </li>
        ))}
      </ul>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      <button
        type="button"
        disabled={enviando || marcadas.size === 0}
        onClick={() => void enviar({ tagId, transacaoIds: [...marcadas] })}
        className="mt-3 min-h-12 w-full rounded-full bg-lev-azul px-5 text-base font-semibold text-white disabled:opacity-60"
      >
        {enviando ? 'Adicionando…' : `Adicionar ${marcadas.size} ${marcadas.size === 1 ? 'compra' : 'compras'} (${formatarReais(soma)})`}
      </button>
    </>
  )
}

export function ListaComprasDaTag({ tagId, compras, acao = tirarDaTagAcao }: { tagId: string; compras: CompraDaTag[]; acao?: Acao }) {
  return (
    <ul className="mt-2 divide-y divide-zinc-100">
      {compras.map((c) => (
        <LinhaCompra key={c.id} tagId={tagId} compra={c} acao={acao} />
      ))}
    </ul>
  )
}

function LinhaCompra({ tagId, compra: c, acao }: { tagId: string; compra: CompraDaTag; acao: Acao }) {
  const { enviando, erro, enviar } = useEnvioSaude(acao)
  return (
    <li className={linha}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
        <span className="block text-sm text-zinc-600">{formatarDia(c.dia)} · {c.grupo}</span>
        <button type="button" disabled={enviando} onClick={() => void enviar({ tagId, transacaoIds: [c.id] })} className="min-h-9 text-sm text-zinc-600 underline underline-offset-4 disabled:opacity-60">
          Tirar da tag<span className="sr-only"> {c.descricao}</span>
        </button>
        {erro && <p role="alert" className="mt-1 text-sm text-red-800">{erro}</p>}
      </span>
      <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
    </li>
  )
}
