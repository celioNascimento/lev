'use client'

import { useCallback, useEffect, useState } from 'react'
import { desligarAvisoAcao, ligarAvisoAcao } from '@/app/contas/pagar/acoes-push'

export type AcoesAvisoNoCelular = {
  ligar: typeof ligarAvisoAcao
  desligar: typeof desligarAvisoAcao
}

export const ACOES_AVISO_NO_CELULAR: AcoesAvisoNoCelular = { ligar: ligarAvisoAcao, desligar: desligarAvisoAcao }

// verificando: ainda olhando | indisponivel: este navegador (ou o servidor) não faz aviso | bloqueado: a pessoa negou a permissão
// desligado: pode ligar | ligado: este celular já recebe.
export type EstadoDoAviso = 'verificando' | 'indisponivel' | 'bloqueado' | 'desligado' | 'ligado'

// A chave pública do servidor vem em base64 "de URL"; o navegador quer bytes.
export function chaveEmBytes(base64: string): Uint8Array<ArrayBuffer> {
  const preenchida = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const bruto = atob(preenchida.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(new ArrayBuffer(bruto.length))
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i)
  return bytes
}

const temSuporte = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// Liga e desliga o aviso das contas NESTE celular (cada navegador guarda a sua própria assinatura).
export function useAvisoNoCelular(chavePublica: string | undefined, acoes: AcoesAvisoNoCelular = ACOES_AVISO_NO_CELULAR) {
  const [estado, setEstado] = useState<EstadoDoAviso>('verificando')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    async function verificar() {
      if (!chavePublica || !temSuporte()) return vivo && setEstado('indisponivel')
      if (Notification.permission === 'denied') return vivo && setEstado('bloqueado')
      try {
        const registro = await navigator.serviceWorker.register('/sw.js')
        const assinatura = await registro.pushManager.getSubscription()
        if (vivo) setEstado(assinatura ? 'ligado' : 'desligado')
      } catch {
        if (vivo) setEstado('indisponivel')
      }
    }
    void verificar()
    return () => {
      vivo = false
    }
  }, [chavePublica])

  const ligar = useCallback(async () => {
    if (!chavePublica || ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      const permissao = await Notification.requestPermission()
      if (permissao !== 'granted') {
        setEstado(permissao === 'denied' ? 'bloqueado' : 'desligado')
        return
      }
      const registro = await navigator.serviceWorker.register('/sw.js')
      const assinatura = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chavePublica) })
      const { endpoint, keys } = assinatura.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
      const resposta = await acoes.ligar({ endpoint: endpoint ?? '', p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' })
      if (!resposta.ok) {
        // O servidor não guardou: desfaz aqui também, para não ficar "ligado" só no celular.
        await assinatura.unsubscribe().catch(() => false)
        setErro(resposta.erro)
        return
      }
      setEstado('ligado')
    } catch {
      setErro('Não consegui ligar o aviso neste celular. Tente de novo.')
    } finally {
      setOcupado(false)
    }
  }, [acoes, chavePublica, ocupado])

  const desligar = useCallback(async () => {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      const registro = await navigator.serviceWorker.register('/sw.js')
      const assinatura = await registro.pushManager.getSubscription()
      if (assinatura) {
        const resposta = await acoes.desligar(assinatura.endpoint)
        if (!resposta.ok) {
          setErro(resposta.erro)
          return
        }
        await assinatura.unsubscribe().catch(() => false)
      }
      setEstado('desligado')
    } catch {
      setErro('Não consegui desligar o aviso agora. Tente de novo.')
    } finally {
      setOcupado(false)
    }
  }, [acoes, ocupado])

  return { estado, ocupado, erro, ligar, desligar }
}
