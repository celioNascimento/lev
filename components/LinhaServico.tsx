'use client'

import { apagarServicoAcao } from '@/app/veiculos/acoes'
import { useApagarRegistro } from '@/hooks/useApagarRegistro'
import { formatarReais } from '@/lib/financas/formatar'
import { dataBR, formatarKm } from '@/lib/veiculos/formatar'
import type { ServicoVisto } from '@/lib/veiculos/manutencao-tela'

type Resposta = { ok: true } | { ok: false; erro: string }

// Um serviço feito (com todos os itens): data, km, valor (se informado) e Apagar com confirmação. O gasto nas Contas continua.
export function LinhaServico({ veiculoId, servico, apagar = apagarServicoAcao }: { veiculoId: string; servico: ServicoVisto; apagar?: (e: { veiculoId: string; servicoId: string }) => Promise<Resposta> }) {
  const ap = useApagarRegistro(() => apagar({ veiculoId, servicoId: servico.servicoId }))
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">
          {dataBR(servico.data)}
          <span className="block text-sm text-zinc-600">{servico.itens.join(', ')}</span>
        </span>
        <span className="whitespace-nowrap text-right text-base tabular-nums text-zinc-900">
          {formatarKm(servico.km)}
          {servico.valor !== null && <span className="block text-sm text-zinc-600">{formatarReais(servico.valor)}</span>}
        </span>
      </div>
      {ap.confirmando ? (
        <div className="mt-2 rounded-xl bg-red-50 p-3">
          <p className="text-base text-red-900">Apagar o serviço de {dataBR(servico.data)}? O gasto nas Contas continua.</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <button type="button" disabled={ap.enviando} onClick={ap.apagar} className="min-h-11 rounded-full bg-lev-vermelho px-4 text-base font-semibold text-white disabled:opacity-60">{ap.enviando ? 'Apagando…' : 'Sim, apagar'}</button>
            <button type="button" disabled={ap.enviando} onClick={ap.cancelar} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não, manter</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={ap.pedir} className="mt-1 min-h-11 rounded-full px-3 text-base text-lev-vermelho">Apagar</button>
      )}
      {ap.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{ap.erro}</p>}
    </li>
  )
}
