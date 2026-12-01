'use client'

import Link from 'next/link'
import { ClipboardCheck, FolderKanban, Home, Landmark, PencilLine, Plus, Settings, Tags, Upload, WalletCards } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import type { IconeMenu, SecaoMenu } from '@/lib/menu-lev'

const ICONES: Record<IconeMenu, LucideIcon> = {
  inicio: Home,
  contas: Landmark,
  projetos: FolderKanban,
  configuracoes: Settings,
  lancar: PencilLine,
  categorias: Tags,
  bancos: Landmark,
  cartao: WalletCards,
  adicionar: Plus,
  conferir: ClipboardCheck,
  importar: Upload,
}

export const linhaDoMenu = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-base'

type Props = {
  titulo: string
  secoes: SecaoMenu[]
  fechar: () => void
  // Entra depois das seções (o ☰ põe aqui o tema e o Sair).
  rodape?: ReactNode
}

// A folha que sobe de baixo, com as seções e os itens. Toque numa linha, no fundo escuro, em Fechar ou Esc fecha.
export function FolhaMenu({ titulo, secoes, fechar, rodape }: Props) {
  const id = useId()
  return (
    <div
      className="fixed inset-0 z-30 flex items-end bg-black/40 sm:items-center sm:justify-center"
      onClick={(e) => e.target === e.currentTarget && fechar()}
      onKeyDown={(e) => e.key === 'Escape' && fechar()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby={id} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-900 sm:max-w-md sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id={id} className="text-xl font-medium text-zinc-900">
            {titulo}
          </h2>
          <button type="button" onClick={fechar} autoFocus className="-mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">
            Fechar
          </button>
        </div>

        <nav aria-label={titulo} className="mt-2">
          {secoes.map((secao) => (
            <div key={secao.titulo ?? 'atalhos'}>
              {secao.titulo && <h3 className="px-3 pb-1 pt-4 text-sm font-medium text-zinc-500">{secao.titulo}</h3>}
              <ul className="flex flex-col">
                {secao.itens.map((item) => {
                  const Icone = ICONES[item.icone]
                  return (
                    <li key={item.rotulo}>
                      {item.href ? (
                        <Link href={item.href} onClick={fechar} className={`${linhaDoMenu} text-zinc-900 hover:bg-zinc-50`}>
                          <Icone aria-hidden size={20} className="shrink-0 text-lev-destaque" />
                          {item.rotulo}
                        </Link>
                      ) : (
                        <span aria-disabled="true" className={`${linhaDoMenu} text-zinc-400`}>
                          <Icone aria-hidden size={20} className="shrink-0" />
                          <span>{item.rotulo}</span>
                          {item.nota && <span className="ml-auto text-sm">{item.nota}</span>}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
        {rodape}
      </div>
    </div>
  )
}
