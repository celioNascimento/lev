'use client'

import { useEffect, useState } from 'react'
import { agoraDoQuadro, type AgoraDoQuadro } from '@/lib/quadro/relogio'

// Quanto em quanto tempo a tela confere a hora (a agenda some o compromisso até 30 segundos depois de ele terminar).
export const INTERVALO_DO_RELOGIO_EM_MS = 30_000

// O "agora" que a tela usa para tirar o que já passou. Começa com o que o servidor desenhou (sem diferença entre servidor e navegador)
// e depois se atualiza sozinho, também quando o aparelho volta a ser olhado (o tablet pausa os relógios com a tela apagada).
// `inicial` nulo = a tela não quer esse filtro: devolve nulo e não liga relógio nenhum.
export function useAgoraDoQuadro(inicial: AgoraDoQuadro | null): AgoraDoQuadro | null {
  const [agora, setAgora] = useState<AgoraDoQuadro | null>(inicial)
  const ligado = inicial !== null

  useEffect(() => {
    if (!ligado) return
    const atualizar = () => setAgora((antes) => {
      const novo = agoraDoQuadro()
      return antes && antes.hoje === novo.hoje && antes.agora === novo.agora ? antes : novo
    })
    atualizar()
    const timer = setInterval(atualizar, INTERVALO_DO_RELOGIO_EM_MS)
    const aoVoltar = () => { if (document.visibilityState === 'visible') atualizar() }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', aoVoltar) }
  }, [ligado])

  return ligado ? agora : null
}
