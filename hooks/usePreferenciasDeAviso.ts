'use client'

import { useState } from 'react'
import { salvarPreferenciaDeAvisoAcao } from '@/app/contas/configuracoes/avisos/acoes'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { ChaveDeAviso } from '@/services/avisos-preferencias'

type Resposta = { ok: true } | { ok: false; erro: string }
export type SalvarPreferenciaDeAviso = (entrada: { chave: ChaveDeAviso; valor: boolean }) => Promise<Resposta>

// O estado das três chaves de aviso: cada toque já grava. Se o servidor recusar, a chave volta ao que era e aparece o motivo.
// Enquanto uma gravação não termina, novos toques esperam (`pendente`).
export function usePreferenciasDeAviso(inicial: PreferenciasDeAviso, salvar: SalvarPreferenciaDeAviso = salvarPreferenciaDeAvisoAcao) {
  const [preferencias, setPreferencias] = useState(inicial)
  const [pendente, setPendente] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function alternar(chave: ChaveDeAviso) {
    if (pendente) return
    const antes = preferencias
    const valor = !preferencias[chave]
    setPreferencias({ ...preferencias, [chave]: valor })
    setErro(null)
    setPendente(true)
    try {
      const r = await salvar({ chave, valor })
      if (!r.ok) {
        setPreferencias(antes)
        setErro(r.erro)
      }
    } catch {
      setPreferencias(antes)
      setErro('Não consegui salvar agora. Tente de novo em instantes.')
    } finally {
      setPendente(false)
    }
  }

  return { preferencias, pendente, erro, alternar }
}
