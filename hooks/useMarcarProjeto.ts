'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesProjeto = {
  marcar: (d: { transacaoId: string; projetoId: string; itemId: string | null; todasParcelas: boolean }) => Promise<Resposta>
  desmarcar: (d: { transacaoId: string }) => Promise<Resposta>
}

// Marca uma compra como gasto de um projeto (ou tira dele). Só estado de envio e erro; recarrega os dados no sucesso.
export function useMarcarProjeto(transacaoId: string, acoes: AcoesProjeto, aoConcluir: () => void) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function rodar(f: () => Promise<Resposta>) {
    if (enviando) return
    setEnviando(true); setErro(null)
    const r = await f()
    setEnviando(false)
    if (!r.ok) { setErro(r.erro); return }
    router.refresh()
    aoConcluir()
  }

  return {
    enviando,
    erro,
    limparErro: () => setErro(null),
    marcar: (projetoId: string, itemId: string | null, todasParcelas: boolean) => rodar(() => acoes.marcar({ transacaoId, projetoId, itemId, todasParcelas })),
    desmarcar: () => rodar(() => acoes.desmarcar({ transacaoId })),
  }
}
