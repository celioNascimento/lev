'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }

// Apagar um registro em dois toques: "Apagar" pede a confirmação, "Sim, apagar" confirma.
export function useApagarRegistro(apagar: () => Promise<Resposta>) {
  const [confirmando, setConfirmando] = useState(false)
  const { enviando, erro, enviar } = useEnvioSaude<void>(apagar)
  return { confirmando, pedir: () => setConfirmando(true), cancelar: () => setConfirmando(false), enviando, erro, apagar: () => void enviar() }
}
