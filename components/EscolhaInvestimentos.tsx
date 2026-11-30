'use client'

type Props = {
  ligado: boolean
  // Sem histórico dos investimentos neste mês, "Com investimentos" fica desligado e o aviso explica por quê.
  disponivel: boolean
  aviso?: string
  onEscolher: (comInvestimentos: boolean) => void
}

const base = 'min-h-10 rounded-full px-4 text-sm font-medium'

// O botão do topo da aba Mês: o saldo só das contas ou das contas com os investimentos. Só desenha; o estado fica no hook.
export function EscolhaInvestimentos({ ligado, disponivel, aviso, onEscolher }: Props) {
  return (
    <div className="mt-3">
      <div role="group" aria-label="O que entra no saldo" className="inline-flex rounded-full bg-white/10 p-1">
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
      {aviso && <p className="mt-1 text-sm text-white/70">{aviso}</p>}
    </div>
  )
}
