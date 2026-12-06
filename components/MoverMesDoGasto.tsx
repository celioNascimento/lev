'use client'

import { desfazerMesGastoAcao, escolherMesGastoAcao } from '@/app/contas/acoes'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'
import { useAlternar } from '@/hooks/useAlternar'
import { opcoesDeMesDoGasto } from '@/lib/financas/mes-do-gasto'
import { rotuloMes } from '@/lib/financas/periodo'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesMesDoGasto = {
  escolher: (d: { transacaoId: string; mes: string }) => Promise<Resposta>
  desfazer: (d: { transacaoId: string }) => Promise<Resposta>
}
export type LinhaMovivel = { id: string; descricao: string; dia: string; mesGasto: string | null }
type Props = { linha: LinhaMovivel; acoes?: AcoesMesDoGasto }

const ACOES_REAIS: AcoesMesDoGasto = { escolher: escolherMesGastoAcao, desfazer: desfazerMesGastoAcao }
const link = 'min-h-9 rounded-lg text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4 disabled:opacity-60'
const nomeDoMes = (m: string) => rotuloMes(m)

// "Esse gasto é de outro mês": a pessoa escolhe a que mês a saída pertence (gráficos, categorias e orçamentos). Saldo e extrato seguem o dia real.
export function MoverMesDoGasto({ linha, acoes = ACOES_REAIS }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const a = useAcaoRapida()
  const escolher = (mes: string) => void a.executar(async () => {
    const r = await acoes.escolher({ transacaoId: linha.id, mes })
    if (r.ok) fechar()
    return r
  })
  const desfazer = () => void a.executar(() => acoes.desfazer({ transacaoId: linha.id }))

  return (
    <span className="block">
      {linha.mesGasto ? (
        <span className="block text-sm text-zinc-700">
          Conta em {nomeDoMes(linha.mesGasto)}.{' '}
          <button type="button" disabled={a.enviando} onClick={desfazer} className={link}>
            Voltar para o mês real<span className="sr-only"> de {linha.descricao}</span>
          </button>
        </span>
      ) : aberto ? (
        <span className="mt-1 block">
          <span className="block text-sm text-zinc-800">Esse gasto é de qual mês?</span>
          <span className="mt-1 flex flex-wrap gap-2">
            {opcoesDeMesDoGasto(linha.dia.slice(0, 7)).map((m) => (
              <button key={m} type="button" disabled={a.enviando} onClick={() => escolher(m)} className="min-h-10 rounded-full px-3 py-1 text-sm font-semibold text-lev-destaque ring-1 ring-lev-azul disabled:opacity-60">
                {nomeDoMes(m)}
              </button>
            ))}
            <button type="button" disabled={a.enviando} onClick={fechar} className={link}>Cancelar</button>
          </span>
        </span>
      ) : (
        <button type="button" onClick={abrir} className={link}>
          Esse gasto é de outro mês<span className="sr-only"> ({linha.descricao})</span>
        </button>
      )}
      {a.erro && <span role="alert" className="mt-1 block rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{a.erro}</span>}
    </span>
  )
}
