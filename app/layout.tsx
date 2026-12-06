import { GeistSans } from 'geist/font/sans'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { LinkNativo } from '@/components/LinkNativo'
import { PerguntaEspaco } from '@/components/PerguntaEspaco'
import { DESCRICAO_DO_APP, NOME_DO_APP } from '@/lib/marca'
import { SCRIPT_TEMA } from '@/lib/tema'

export const metadata: Metadata = {
  // As telas dão só o próprio título ("Entrar"); o template acrescenta o nome do app.
  title: { default: NOME_DO_APP, template: `%s | ${NOME_DO_APP}` },
  description: DESCRICAO_DO_APP,
  applicationName: NOME_DO_APP,
  // Nada de dados financeiros deve ser indexado por buscadores.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: NOME_DO_APP, statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1a23' },
  ],
  colorScheme: 'light dark',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={`${GeistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Põe o tema certo antes de a tela aparecer (sem piscar). */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="flex min-h-full flex-col bg-lev-card font-sans text-zinc-900">
        {children}
        <PerguntaEspaco />
        <LinkNativo />
      </body>
    </html>
  )
}
