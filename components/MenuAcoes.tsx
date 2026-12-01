'use client'

import { EllipsisVertical } from 'lucide-react'
import { FolhaMenu } from '@/components/FolhaMenu'
import { useAlternar } from '@/hooks/useAlternar'
import { ACOES_POR_MODULO, type ModuloId, type SecaoMenu } from '@/lib/menu-lev'

// O ⋮ do canto direito: as ações das telas do módulo. `acoes` troca as do módulo quando a tela tem as suas. Sem ações, nem aparece.
export function MenuAcoes({ modulo, acoes }: { modulo: ModuloId; acoes?: SecaoMenu[] }) {
  const { aberto, abrir, fechar } = useAlternar()
  const secoes = acoes ?? ACOES_POR_MODULO[modulo]
  if (secoes.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label="Mais ações"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        className="-mr-2 flex min-h-11 min-w-11 items-center justify-center rounded-full text-zinc-900 hover:bg-zinc-100"
      >
        <EllipsisVertical aria-hidden size={24} />
      </button>
      {aberto && <FolhaMenu titulo="Mais ações" secoes={secoes} fechar={fechar} />}
    </>
  )
}
