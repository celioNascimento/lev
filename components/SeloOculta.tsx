import { EyeOff } from 'lucide-react'
import { seloOculta } from '@/lib/financas/ocultar'

// Aviso só para quem escondeu o lançamento: "Oculta até 20/12". Sem nomes de quem não vê.
export function SeloOculta({ ate }: { ate?: string | null }) {
  if (!ate) return null
  return (
    <span className="inline-flex items-center gap-1 text-sm text-zinc-600">
      <EyeOff aria-hidden size={14} />
      {seloOculta(ate)}
    </span>
  )
}
