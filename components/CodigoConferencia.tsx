'use client'

import { useCodigo } from '@/hooks/useCodigo'

// O código de conferência de uma chave pública, em letras grandes (para ler em voz alta ou comparar com a outra tela).
export function CodigoConferencia({ chavePublica, rotulo }: { chavePublica: string | null; rotulo: string }) {
  const codigo = useCodigo(chavePublica)
  return (
    <p aria-label={rotulo} className="rounded-xl bg-zinc-100 px-3 py-2 text-center font-mono text-xl font-semibold tracking-wide text-zinc-900">
      {codigo ?? '…'}
    </p>
  )
}
