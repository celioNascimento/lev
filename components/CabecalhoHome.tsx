import { MenuLev } from '@/components/MenuLev'

// A barra da tela inicial, igual à dos módulos: ☰ com o menu do Levia (módulos, tema, Sair) e o título. Sem ⋮, porque a home não tem ações.
export function CabecalhoHome() {
  return (
    <header className="border-b border-zinc-200 bg-lev-card px-5 text-zinc-900">
      <div className="mx-auto w-full max-w-2xl">
        <div className="grid min-h-14 grid-cols-[1fr_auto_1fr] items-center gap-1">
          <div className="flex items-center justify-start">
            <MenuLev />
          </div>
          <h1 className="text-center text-xl font-medium">Início</h1>
          <span />
        </div>
      </div>
    </header>
  )
}
