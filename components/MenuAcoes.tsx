'use client'

import { EllipsisVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { Folha } from '@/components/Folha'
import { FolhaMenu } from '@/components/FolhaMenu'
import { CartaoDaLista, LinhaBotao } from '@/components/ListaDeCards'
import { useAlternar } from '@/hooks/useAlternar'
import { ACOES_POR_MODULO, type ModuloId, type SecaoMenu } from '@/lib/menu-lev'

// Uma folha própria da tela, aberta por uma linha no fim do ⋮ (ex.: as configurações do projeto).
export type PainelDoMenu = { rotulo: string; titulo: string; conteudo: ReactNode }

// O ⋮ do canto direito: as ações das telas do módulo. `acoes` troca as do módulo quando a tela tem as suas; `painel` acrescenta uma linha que abre uma folha com o conteúdo.
// `extra` é um encaixe de servidor no fim da folha (ex.: a linha "Atualizar saldos", que só adulto vê); quando vem nulo, não ocupa nada.
// Sem ações nem painel, nem aparece.
export function MenuAcoes({ modulo, acoes, painel, extra }: { modulo: ModuloId; acoes?: SecaoMenu[]; painel?: PainelDoMenu; extra?: ReactNode }) {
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
        className="-mr-2 flex min-h-11 min-w-11 items-center justify-center rounded-full text-lev-destaque hover:bg-zinc-100"
      >
        <EllipsisVertical aria-hidden size={24} />
      </button>
      {menu.aberto && (
        <FolhaMenu
          titulo="Mais ações"
          secoes={secoes}
          fechar={menu.fechar}
          rodape={
            <>
              {extra}
              {painel && (
                <CartaoDaLista titulo={null} variante="folha">
                  <LinhaBotao item={{ rotulo: painel.rotulo, icone: 'configuracoes', href: null }} aoTocar={() => { menu.fechar(); folha.abrir() }} />
                </CartaoDaLista>
              )}
            </>
          }
        />
      )}
      {folha.aberto && painel && <Folha titulo={painel.titulo} fechar={folha.fechar}>{painel.conteudo}</Folha>}
    </>
  )
}
