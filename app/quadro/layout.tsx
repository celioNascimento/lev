import { BarraAbasQuadro } from '@/components/BarraAbasQuadro'
import { LinkGerirFamilia } from '@/components/LinkGerirFamilia'

export default function LayoutQuadro({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo pb-24">
      {children}
      <LinkGerirFamilia />
      <BarraAbasQuadro />
    </div>
  )
}
