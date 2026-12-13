import { BarraAbasQuadro } from '@/components/BarraAbasQuadro'

export default function LayoutQuadro({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo pb-24">
      {children}
      <BarraAbasQuadro />
    </div>
  )
}
