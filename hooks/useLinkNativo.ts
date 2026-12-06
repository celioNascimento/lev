'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { ouvirLinksDoApp, type PararDeOuvir } from '@/lib/native/app'
import { caminhoDoLinkNativo } from '@/lib/native/link'

// No app Android, abre a tela certa quando chega um link levia://app/<caminho> (o widget usa isso ao ser tocado).
// Só segue links no formato aceito (lib/native/link.ts); o resto é ignorado em silêncio. No navegador comum não faz nada.
export function useLinkNativo(ouvir: (aoAbrir: (link: string) => void) => Promise<PararDeOuvir> = ouvirLinksDoApp) {
  const router = useRouter()
  useEffect(() => {
    let ativo = true
    let parar: PararDeOuvir | null = null
    ouvir((link) => {
      const caminho = caminhoDoLinkNativo(link)
      if (caminho) router.push(caminho)
    })
      .then((p) => {
        // O componente já saiu da tela antes de a ponte responder: solta o ouvinte na hora.
        if (ativo) parar = p
        else p()
      })
      .catch(() => {
        // Sem a ponte (ou ela falhou), o site segue normal.
      })
    return () => {
      ativo = false
      parar?.()
    }
  }, [ouvir, router])
}
