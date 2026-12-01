'use client'

import { desmarcarRendaAcao, marcarRendaAcao } from '@/app/contas/acoes'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesRenda = {
  marcar: (d: { transacaoId: string }) => Promise<Resposta>
  desmarcar: (d: { transacaoId: string }) => Promise<Resposta>
}
type Props = { linha: { id: string; descricao: string; renda: boolean }; acoes?: AcoesRenda }

const ACOES_REAIS: AcoesRenda = { marcar: marcarRendaAcao, desmarcar: desmarcarRendaAcao }

// "É renda": faz a entrada valer como renda no mês (ex.: o salário que chega como transferência da mesma pessoa).
export function MarcarRenda({ linha, acoes = ACOES_REAIS }: Props) {
  const a = useAcaoRapida()
  return (
    <>
      <button
        type="button"
        disabled={a.enviando}
        onClick={() => void a.executar(() => (linha.renda ? acoes.desmarcar({ transacaoId: linha.id }) : acoes.marcar({ transacaoId: linha.id })))}
        className="min-h-9 rounded-lg text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4 disabled:opacity-60"
      >
        {a.enviando ? 'Salvando…' : linha.renda ? 'Tirar de renda' : 'É renda'}
        <span className="sr-only"> em {linha.descricao}</span>
      </button>
      {a.erro && <span role="alert" className="block text-sm text-red-800">{a.erro}</span>}
    </>
  )
}
