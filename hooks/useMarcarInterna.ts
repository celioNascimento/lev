'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesInterna = {
  saque: (d: { transacaoId: string; contaDestinoId: string }) => Promise<Resposta>
  pessoa: (d: { transacaoId: string }) => Promise<Resposta>
  desfazer: (d: { transacaoId: string }) => Promise<Resposta>
}

// Marca uma movimentação do banco como dinheiro da casa (ou desfaz). Só estado de envio e erro; recarrega os dados no sucesso.
export function useMarcarInterna(transacaoId: string, acoes: AcoesInterna, aoConcluir: () => void) {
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
    marcarSaque: (contaDestinoId: string) => rodar(() => acoes.saque({ transacaoId, contaDestinoId })),
    marcarPessoa: () => rodar(() => acoes.pessoa({ transacaoId })),
    desfazer: () => rodar(() => acoes.desfazer({ transacaoId })),
  }
}
