'use client'

import { useState } from 'react'
import { arquivarVeiculoAcao, encerrarContasDoVeiculoAcao } from '@/app/veiculos/acoes'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'

type Resposta = { ok: true } | { ok: false; erro: string }

// Vendeu ou deu baixa? Arquivar tira da lista ativa e dos avisos, mas o histórico fica. Dá para desarquivar.
export function ArquivarVeiculo({ veiculo, contasAbertas = 0, arquivar = arquivarVeiculoAcao, encerrarContas = encerrarContasDoVeiculoAcao }: { veiculo: { id: string; arquivado: boolean }; contasAbertas?: number; arquivar?: (e: { id: string; arquivado: boolean }) => Promise<Resposta>; encerrarContas?: (e: { veiculoId: string }) => Promise<Resposta> }) {
  const { enviando, erro, executar } = useAcaoRapida()
  // Ao arquivar, oferece apagar as contas a pagar dos vencimentos que ainda estão abertas (marcado por padrão: vendeu, não vai mais pagar).
  const [encerrar, setEncerrar] = useState(true)
  const oferece = !veiculo.arquivado && contasAbertas > 0
  async function alternar(): Promise<Resposta> {
    const r = await arquivar({ id: veiculo.id, arquivado: !veiculo.arquivado })
    if (!r.ok || !oferece || !encerrar) return r
    return encerrarContas({ veiculoId: veiculo.id })
  }
  return (
    <section aria-label="Arquivar veículo">
      <h3 className="text-lg font-medium text-zinc-900">{veiculo.arquivado ? 'Veículo arquivado' : 'Vendeu ou deu baixa?'}</h3>
      <p className="mt-1 text-base text-zinc-700">
        {veiculo.arquivado
          ? 'Ele não aparece na lista ativa nem nos avisos, mas o histórico continua guardado.'
          : 'Arquivar tira o veículo da lista ativa e dos avisos. O histórico continua guardado e você pode desarquivar quando quiser.'}
      </p>
      {oferece && (
        <label className="mt-3 flex items-start gap-3 text-base text-zinc-800">
          <input type="checkbox" checked={encerrar} onChange={(e) => setEncerrar(e.target.checked)} className="mt-1 size-5" />
          <span>Apagar também {contasAbertas === 1 ? 'a conta a pagar aberta' : `as ${contasAbertas} contas a pagar abertas`} dos vencimentos (as já pagas ficam).</span>
        </label>
      )}
      <button
        type="button"
        disabled={enviando}
        onClick={() => void executar(alternar)}
        className="mt-3 min-h-11 rounded-full border border-lev-destaque px-4 text-base font-semibold text-lev-destaque disabled:opacity-60"
      >
        {enviando ? 'Salvando…' : veiculo.arquivado ? 'Desarquivar' : 'Arquivar veículo'}
      </button>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </section>
  )
}
