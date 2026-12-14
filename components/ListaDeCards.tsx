'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ICONES_LISTA } from '@/components/icones-lista'
import type { ItemLista, SecaoLista, TomLista, VarianteLista } from '@/lib/lista-padrao'

// O modelo de lista do Levia (o das Configurações): um card por seção, com o rótulo no alto e linhas com
// ícone, título, descrição, valor ou aviso à direita e a seta. Telas, menus ☰ e ⋮ usam este mesmo desenho.

const TONS: Record<TomLista, string> = { bom: 'text-lev-verde', ruim: 'text-lev-vermelho', atencao: 'text-amber-800' }

const CLASSE_LINHA = 'flex min-h-14 w-full items-center gap-3 rounded-2xl px-2.5 py-1.5 text-left hover:bg-zinc-50'

// O miolo de uma linha. `perigo` pinta o ícone e o título de vermelho (ex.: Sair).
function MioloDaLinha({ item, seta = true, perigo = false }: { item: ItemLista; seta?: boolean; perigo?: boolean }) {
  const Icone = ICONES_LISTA[item.icone]
  return (
    <>
      <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full ${perigo ? 'bg-lev-vermelho/10 text-lev-vermelho' : 'bg-lev-destaque/10 text-lev-destaque'}`}>
        <Icone size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`line-clamp-2 break-words text-base font-medium ${perigo ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{item.rotulo}</span>
        {(item.descricao || item.quando) && (
          <span className="block text-sm text-zinc-600">
            {item.descricao}
            {item.quando && (
              <>
                {item.descricao && ' · '}
                <span className={`whitespace-nowrap font-medium ${item.tom ? TONS[item.tom] : 'text-zinc-700'}`}>{item.quando}</span>
              </>
            )}
          </span>
        )}
        {item.aviso && <span className="mt-1 inline-block rounded-full bg-amber-50 px-3 py-0.5 text-sm text-amber-900">{item.aviso}</span>}
      </span>
      {item.valor && <span className={`shrink-0 whitespace-nowrap text-sm font-medium tabular-nums ${item.tom ? TONS[item.tom] : 'text-zinc-700'}`}>{item.valor}</span>}
      {item.ponto && (
        <>
          <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-lev-ouro" />
          <span className="sr-only">Pede atenção</span>
        </>
      )}
      {seta && <ChevronRight aria-hidden size={20} className="shrink-0 text-zinc-400" />}
    </>
  )
}

// Um card de seção: rótulo e as linhas. `folha` é a versão para dentro de uma folha que sobe de baixo (sem moldura própria).
export function CartaoDaLista({ titulo, variante = 'cartao', children }: { titulo: string | null; variante?: VarianteLista; children: ReactNode }) {
  const moldura = variante === 'cartao' ? 'rounded-2xl bg-lev-card p-2 shadow-sm ring-1 ring-zinc-200' : ''
  const Titulo = variante === 'cartao' ? 'h2' : 'h3'
  return (
    <section aria-label={titulo ?? undefined} className={moldura}>
      {titulo && <Titulo className="px-2.5 pb-0.5 pt-2 text-sm font-medium text-zinc-500">{titulo}</Titulo>}
      <ul className="divide-y divide-zinc-100">{children}</ul>
    </section>
  )
}

// Uma linha que faz algo em vez de abrir uma tela (ex.: Tema, Sair). Tem a mesma cara das outras.
export function LinhaBotao({ item, aoTocar, perigo = false, expandido }: { item: ItemLista; aoTocar: () => void; perigo?: boolean; expandido?: boolean }) {
  return (
    <li>
      <button type="button" onClick={aoTocar} aria-expanded={expandido} className={CLASSE_LINHA}>
        <MioloDaLinha item={item} seta={!perigo} perigo={perigo} />
      </button>
    </li>
  )
}

function Linha({ item, aoEscolher }: { item: ItemLista; aoEscolher?: () => void }) {
  if (item.href === null) {
    return (
      <li>
        <span aria-disabled="true" className={`${CLASSE_LINHA} text-zinc-400`}>
          <MioloDaLinha item={item} seta={false} />
          {item.nota && <span className="shrink-0 text-sm">{item.nota}</span>}
        </span>
      </li>
    )
  }
  return (
    <li>
      <Link href={item.href} onClick={aoEscolher} className={CLASSE_LINHA}>
        <MioloDaLinha item={item} />
      </Link>
    </li>
  )
}

type Props = {
  secoes: SecaoLista[]
  variante?: VarianteLista
  // Roda ao tocar numa linha (os menus fecham a folha aqui). Opcional: as telas não passam.
  aoEscolher?: () => void
}

// Os cards de uma lista, um por seção. Seção sem linhas não aparece.
export function ListaDeCards({ secoes, variante = 'cartao', aoEscolher }: Props) {
  return (
    <>
      {secoes
        .filter((s) => s.itens.length > 0)
        .map((secao) => (
          <CartaoDaLista key={secao.titulo ?? 'atalhos'} titulo={secao.titulo} variante={variante}>
            {secao.itens.map((item) => (
              <Linha key={item.rotulo} item={item} aoEscolher={aoEscolher} />
            ))}
          </CartaoDaLista>
        ))}
    </>
  )
}
