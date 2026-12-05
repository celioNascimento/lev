import { Plus } from 'lucide-react'
import Link from 'next/link'
import { ROTAS_CONTAS } from '@/lib/listas-contas'

// Botão redondo fixo no canto de baixo, à direita, acima da barra de abas: lançar um gasto ou uma entrada à mão.
// 5,5rem = a altura da barra de abas (com folga) + a área segura do aparelho.
export function BotaoLancar() {
  return (
    <Link
      href={ROTAS_CONTAS.lancamento}
      aria-label="Lançar gasto ou entrada à mão"
      title="Lançar gasto ou entrada à mão"
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-5 z-10 flex size-14 items-center justify-center rounded-full bg-lev-azul text-white shadow-lg"
    >
      <Plus aria-hidden size={26} />
    </Link>
  )
}
