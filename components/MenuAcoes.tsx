'use client'

import { EllipsisVertical, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { Folha } from '@/components/Folha'
import { FolhaMenu, linhaDoMenu } from '@/components/FolhaMenu'
import { useAlternar } from '@/hooks/useAlternar'
import { ACOES_POR_MODULO, type ModuloId, type SecaoMenu } from '@/lib/menu-lev'

// Uma folha própria da tela, aberta por uma linha no fim do ⋮ (ex.: as configurações do projeto).
export type PainelDoMenu = { rotulo: string; titulo: string; conteudo: ReactNode }

// O ⋮ do canto direito: as ações das telas do módulo. `acoes` troca as do módulo quando a tela tem as suas; `painel` acrescenta uma linha que abre uma folha com o conteúdo.
// Sem ações nem painel, nem aparece.
export function MenuAcoes({ modulo, acoes, painel }: { modulo: ModuloId; acoes?: SecaoMenu[]; painel?: PainelDoMenu }) {
  const menu = useAlternar()
  const folha = useAlternar()
  const secoes = acoes ?? ACOES_POR_MODULO[modulo]
  if (secoes.length === 0 && !painel) return null

  return (
    <>
      <button
        type="button"
        onClick={menu.abrir}
        aria-label="Mais ações"
        aria-haspopup="dialog"
        aria-expanded={menu.aberto}
        className="-mr-2 flex min-h-11 min-w-11 items-center justify-center rounded-full text-zinc-900 hover:bg-zinc-100"
      >
        <EllipsisVertical aria-hidden size={24} />
      </button>
      {menu.aberto && (
        <FolhaMenu
          titulo="Mais ações"
          secoes={secoes}
          fechar={menu.fechar}
          rodape={
            painel && (
              <button type="button" onClick={() => { menu.fechar(); folha.abrir() }} className={`${linhaDoMenu} mt-2 text-zinc-900 hover:bg-zinc-50`}>
                <Settings aria-hidden size={20} className="shrink-0 text-lev-destaque" />
                {painel.rotulo}
              </button>
            )
          }
        />
      )}
      {folha.aberto && painel && <Folha titulo={painel.titulo} fechar={folha.fechar}>{painel.conteudo}</Folha>}
    </>
  )
}
