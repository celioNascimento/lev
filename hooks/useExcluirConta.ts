'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { cancelarExclusaoAcao, pedirExclusaoAcao } from '@/app/excluir-conta/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { confirmouExclusao, ERRO_EXCLUSAO_SEM_CONFIRMAR } from '@/lib/privacidade/exclusao'

export type AcoesExclusao = { pedir: typeof pedirExclusaoAcao; cancelar: typeof cancelarExclusaoAcao }
export const ACOES_EXCLUSAO: AcoesExclusao = { pedir: pedirExclusaoAcao, cancelar: cancelarExclusaoAcao }

// Pedir a exclusão (digitar a palavra, marcar que entendeu e, se houver bancos autorizados na Família, escolher o que fazer com eles)
// e cancelar durante a carência. O servidor confere tudo de novo.
export function useExcluirConta(acoes: AcoesExclusao) {
  const router = useRouter()
  const [confirmacao, setConfirmacao] = useState('')
  const [entendi, setEntendi] = useState(false)
  const [desconectarBancos, setDesconectarBancos] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function rodar(f: () => Promise<{ ok: true } | { ok: false; erro: string }>) {
    if (ocupado) return
    setErro(null)
    setOcupado(true)
    try {
      const r = await comLimite(f())
      if (!r.ok) setErro(r.erro)
      else router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  async function pedir() {
    if (!entendi || !confirmouExclusao(confirmacao)) {
      setErro(ERRO_EXCLUSAO_SEM_CONFIRMAR)
      return
    }
    await rodar(() => acoes.pedir({ confirmacao, entendi, desconectarBancos }))
  }

  const cancelar = () => rodar(() => acoes.cancelar())

  return { confirmacao, setConfirmacao, entendi, setEntendi, desconectarBancos, setDesconectarBancos, ocupado, erro, pedir, cancelar }
}
