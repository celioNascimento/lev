'use client'

import { useState } from 'react'
import { aprovarConsentimentoAcao, recusarConsentimentoAcao } from '@/app/oauth/consentimento/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import type { PermissaoDaConexao } from '@/lib/mcp/permissao'

export type AcoesDoConsentimento = { aprovar: typeof aprovarConsentimentoAcao; recusar: typeof recusarConsentimentoAcao; ir: (url: string) => void }
export const ACOES_DO_CONSENTIMENTO: AcoesDoConsentimento = {
  aprovar: aprovarConsentimentoAcao,
  recusar: recusarConsentimentoAcao,
  ir: (url) => window.location.assign(url),
}

// Estado da tela de consentimento: a permissão escolhida (começa em "só leitura"), aprovar e recusar.
// O endereço de volta vem do servidor, já conferido; a tela só leva o navegador até ele.
export function useConsentimento(authorizationId: string, acoes: AcoesDoConsentimento) {
  const [permissao, setPermissao] = useState<PermissaoDaConexao>('leitura')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function decidir(fazer: () => Promise<{ ok: true; url: string } | { ok: false; erro: string }>) {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(fazer())
      if (!r.ok) {
        setErro(r.erro)
        setOcupado(false)
        return
      }
      // Fica ocupado: o navegador está saindo da tela.
      acoes.ir(r.url)
    } catch (e) {
      setErro(mensagemDeFalha(e))
      setOcupado(false)
    }
  }

  return {
    permissao,
    setPermissao,
    ocupado,
    erro,
    aprovar: () => decidir(() => acoes.aprovar(authorizationId, permissao)),
    recusar: () => decidir(() => acoes.recusar(authorizationId)),
  }
}
