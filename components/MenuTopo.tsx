'use client'

import { ClipboardCheck, Home, Landmark, Menu, PencilLine, Plus, Settings, Tags, Upload, WalletCards } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useId } from 'react'
import { useAlternar } from '@/hooks/useAlternar'
import { SECOES_MENU, type IconeMenu } from '@/lib/menu-topo'

const ICONES: Record<IconeMenu, LucideIcon> = {
  inicio: Home,
  lancar: PencilLine,
  configuracoes: Settings,
  categorias: Tags,
  bancos: Landmark,
  cartao: WalletCards,
  adicionar: Plus,
  conferir: ClipboardCheck,
  importar: Upload,
}

const linha = 'flex min-h-12 items-center gap-3 rounded-xl px-3 text-base'

// O botão ☰ do topo azul: abre uma folha que sobe de baixo (como a das categorias do cartão) com os atalhos e os ajustes.
// Toque numa linha, no fundo escuro ou em Fechar (ou a tecla Esc) fecha.
export function MenuTopo() {
  const { aberto, abrir, fechar } = useAlternar()
  const titulo = useId()

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        className="-mr-2 flex min-h-10 min-w-10 items-center justify-center rounded-full text-white hover:bg-white/10"
      >
        <Menu aria-hidden size={24} />
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-30 flex items-end bg-black/40 sm:items-center sm:justify-center"
          onClick={(e) => e.target === e.currentTarget && fechar()}
          onKeyDown={(e) => e.key === 'Escape' && fechar()}
        >
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-900 sm:max-w-md sm:rounded-3xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id={titulo} className="text-xl font-medium text-zinc-900">
                Menu
              </h2>
              <button type="button" onClick={fechar} autoFocus className="-mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-azul">
                Fechar
              </button>
            </div>

            <nav aria-label="Menu" className="mt-2">
              {SECOES_MENU.map((secao) => (
                <div key={secao.titulo ?? 'atalhos'}>
                  {secao.titulo && <h3 className="px-3 pb-1 pt-4 text-sm font-medium text-zinc-500">{secao.titulo}</h3>}
                  <ul className="flex flex-col">
                    {secao.itens.map((item) => {
                      const Icone = ICONES[item.icone]
                      return (
                        <li key={item.rotulo}>
                          {item.href ? (
                            <Link href={item.href} onClick={fechar} className={`${linha} text-zinc-900 hover:bg-zinc-50`}>
                              <Icone aria-hidden size={20} className="shrink-0 text-lev-azul" />
                              {item.rotulo}
                            </Link>
                          ) : (
                            <span aria-disabled="true" className={`${linha} text-zinc-400`}>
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
          </div>
        </div>
      )}
    </>
  )
}
