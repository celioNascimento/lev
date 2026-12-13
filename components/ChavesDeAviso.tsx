'use client'

import { usePreferenciasDeAviso, type SalvarPreferenciaDeAviso } from '@/hooks/usePreferenciasDeAviso'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { type ChaveDeAviso } from '@/services/avisos-preferencias'

const TEXTOS: Record<ChaveDeAviso, { titulo: string; descricao: string }> = {
  contas: { titulo: 'Contas a pagar', descricao: 'Às 8h, as contas que vencem hoje, amanhã ou estão atrasadas.' },
  compromissos: { titulo: 'Compromissos', descricao: 'Uma hora antes de cada compromisso e na véspera, às 20h.' },
  casa: { titulo: 'Casa e família', descricao: 'Na hora: convite novo, tarefa ou lembrete para você e pedidos de permissão.' },
  cartao: { titulo: 'Cartão e orçamento', descricao: 'Fatura que vence ou fechou sem o total do app, limite alto, fatura que não confere, orçamento perto do teto e orçamento estourado.' },
  resumo: { titulo: 'Resumo da manhã', descricao: 'Os compromissos do dia no aviso das 8h.' },
  valores: { titulo: 'Mostrar valores', descricao: 'Os avisos de contas mostram quanto é cada uma. O valor pode aparecer na tela bloqueada.' },
}

// As chaves valem para a PESSOA (todos os celulares dela). Só aparecem as que o papel dela pode ter (filho não vê "Contas").
export function ChavesDeAviso({ inicial, chaves, salvar }: { inicial: PreferenciasDeAviso; chaves: ChaveDeAviso[]; salvar?: SalvarPreferenciaDeAviso }) {
  const p = usePreferenciasDeAviso(inicial, salvar)
  if (chaves.length === 0) return null
  return (
    <div className="mt-3">
      <p className="text-sm text-zinc-600">O que você quer receber. Vale para todos os seus celulares com o aviso ligado.</p>
      <ul className="mt-1 divide-y divide-zinc-100">
        {chaves.map((c) => {
          const ligada = p.preferencias[c]
          return (
            <li key={c} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className={`text-base font-medium ${ligada ? 'text-zinc-900' : 'text-zinc-500'}`}>{TEXTOS[c].titulo}</p>
                <p className="text-sm text-zinc-600">{TEXTOS[c].descricao}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={ligada}
                aria-label={`Aviso: ${TEXTOS[c].titulo}`}
                disabled={p.pendente}
                onClick={() => void p.alternar(c)}
                className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${ligada ? 'bg-lev-destaque' : 'bg-zinc-300'}`}
              >
                <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-lev-card shadow transition-all ${ligada ? 'left-7' : 'left-1'}`} />
              </button>
            </li>
          )
        })}
      </ul>
      {p.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{p.erro}</p>}
    </div>
  )
}
