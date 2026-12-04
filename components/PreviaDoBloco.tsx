import { Suspense } from 'react'
import { BlocoDeCartao } from '@/components/BlocoDeCartao'
import { FichasDaHome } from '@/components/ResumoDaHome'
import type { FichaId } from '@/components/ResumoHome'
import { defDoBloco, type BlocoId } from '@/lib/home/blocos'

// A prévia de um bloco na tela Personalizar: o MESMO bloco da tela inicial, com os dados de agora e no espaço escolhido.
// `inert`: é só para olhar (tocar na prévia não deve sair da tela de personalizar).
export function PreviaDoBloco({ id }: { id: BlocoId }) {
  const def = defDoBloco(id)
  if (!def) return null
  return (
    <Suspense fallback={<p className="text-sm text-zinc-600">Carregando a prévia…</p>}>
      {def.forma === 'ficha' ? <FichasDaHome ordem={[id as FichaId]} /> : <BlocoDeCartao id={id} />}
    </Suspense>
  )
}
