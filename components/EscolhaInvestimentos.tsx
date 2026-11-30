'use client'

type Props = {
  ligado: boolean
  // Sem histórico dos investimentos neste mês, "Com investimentos" fica desligado.
  disponivel: boolean
  onEscolher: (comInvestimentos: boolean) => void
}

const base = 'min-h-9 rounded-full px-3 text-sm font-medium'

// O botão do canto do gráfico: o saldo só das contas ou das contas com os investimentos. Só desenha; o estado fica no hook.
export function EscolhaInvestimentos({ ligado, disponivel, onEscolher }: Props) {
  return (
    <div role="group" aria-label="O que entra no saldo" className="inline-flex rounded-full bg-white/10 p-0.5">
      <button type="button" aria-pressed={!ligado} onClick={() => onEscolher(false)} className={`${base} ${!ligado ? 'bg-white text-lev-azul' : 'text-white/80'}`}>
        Só contas
      </button>
      <button
        type="button"
        aria-pressed={ligado}
        disabled={!disponivel}
        onClick={() => onEscolher(true)}
        className={`${base} ${ligado ? 'bg-white text-lev-azul' : 'text-white/80'} disabled:text-white/40`}
      >
        Com investimentos
      </button>
    </div>
  )
}
