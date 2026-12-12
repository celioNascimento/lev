'use client'

import { useState } from 'react'
import { consolidarParAcao, previaParAcao, recusarParAcao } from '@/app/contas/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { Herda } from '@/lib/financas/conciliacao-erros'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

type Resposta = { ok: true } | { ok: false; erro: string }
export type ParaJuntar = { manualId: string; bancoId: string }

export type AcoesConciliacao = {
  previa: typeof previaParAcao
  consolidar: typeof consolidarParAcao
  recusar: typeof recusarParAcao
}

export const ACOES_CONCILIACAO: AcoesConciliacao = { previa: previaParAcao, consolidar: consolidarParAcao, recusar: recusarParAcao }

// "É o mesmo" em dois toques: o primeiro pede a prévia (nada é gravado) e mostra o que o lançamento do banco herda; o segundo junta.
// "São dois": o Levia não pergunta de novo sobre o par.
export function useParesDuplicados(acoes: AcoesConciliacao) {
  const [alvo, setAlvo] = useState<ParaJuntar | null>(null)
  const [herda, setHerda] = useState<Herda | null>(null)
  const [lendo, setLendo] = useState(false)
  const [erroPrevia, setErroPrevia] = useState<string | null>(null)
  const juntar = useEnvioSaude<ParaJuntar>((e) => acoes.consolidar(e) as Promise<Resposta>)
  const recusar = useEnvioSaude<ParaJuntar>((e) => acoes.recusar(e) as Promise<Resposta>)

  async function escolher(par: ParaJuntar) {
    if (lendo) return
    setLendo(true); setErroPrevia(null)
    try {
      const r = await comLimite(acoes.previa(par))
      if (!r.ok) { setErroPrevia(r.erro); return }
      setAlvo(par); setHerda(r.herda)
    } catch (e) {
      setErroPrevia(mensagemDeFalha(e))
    } finally {
      setLendo(false)
    }
  }

  function voltar() { setAlvo(null); setHerda(null); setErroPrevia(null) }

  async function confirmar() {
    if (!alvo) return
    if (await juntar.enviar(alvo)) voltar()
  }

  return { alvo, herda, lendo, escolher, voltar, confirmar, juntando: juntar.enviando, recusando: recusar.enviando, recusarPar: recusar.enviar, erro: erroPrevia ?? juntar.erro ?? recusar.erro }
}
