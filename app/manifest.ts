import type { MetadataRoute } from 'next'
import { DESCRICAO_DO_APP, NOME_DO_APP } from '@/lib/marca'

// Torna o site instalável no celular (PWA), sem passar por loja de apps.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: NOME_DO_APP,
    short_name: NOME_DO_APP,
    description: DESCRICAO_DO_APP,
    lang: 'pt-BR',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1e1c6e',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
