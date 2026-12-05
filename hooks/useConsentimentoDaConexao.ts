'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { registrarConsentimentoBancoAcao, retirarConsentimentoBancoAcao } from '@/app/contas/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { ERRO_OPEN_FINANCE_SEM_MARCAR } from '@/lib/legal/open-finance'

export type AcoesConsentimento = { registrar: typeof registrarConsentimentoBancoAcao; retirar: typeof retirarConsentimentoBancoAcao }
export const ACOES_CONSENTIMENTO: AcoesConsentimento = { registrar: registrarConsentimentoBancoAcao, retirar: retirarConsentimentoBancoAcao }

// Registrar (ou voltar a dar) a autorização do Open Finance de uma conexão, ou retirá-la. Retirar pede confirmação; o servidor confere de novo.
export function useConsentimentoDaConexao(conexaoId: string, acoes: AcoesConsentimento) {
  const router = useRouter()
  const [aceito, setAceito] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function rodar(f: () => Promise<{ ok: true } | { ok: false; erro: string }>) {
    if (ocupado) return
    setErro(null)
    setOcupado(true)
    try {
      const r = await comLimite(f())
      if (!r.ok) setErro(r.erro)
      else {
        setAceito(false)
        setConfirmando(false)
        router.refresh()
      }
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  async function registrar() {
    if (!aceito) {
      setErro(ERRO_OPEN_FINANCE_SEM_MARCAR)
      return
    }
    await rodar(() => acoes.registrar({ conexaoId, aceito }))
  }

  const retirar = () => rodar(() => acoes.retirar({ conexaoId }))

  return { aceito, setAceito, confirmando, setConfirmando, ocupado, erro, registrar, retirar }
}
