'use client'

import { arquivarVeiculoAcao } from '@/app/veiculos/acoes'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'

type Resposta = { ok: true } | { ok: false; erro: string }

// Vendeu ou deu baixa? Arquivar tira da lista ativa e dos avisos, mas o histórico fica. Dá para desarquivar.
export function ArquivarVeiculo({ veiculo, arquivar = arquivarVeiculoAcao }: { veiculo: { id: string; arquivado: boolean }; arquivar?: (e: { id: string; arquivado: boolean }) => Promise<Resposta> }) {
  const { enviando, erro, executar } = useAcaoRapida()
  return (
    <section aria-label="Arquivar veículo">
      <h3 className="text-lg font-medium text-zinc-900">{veiculo.arquivado ? 'Veículo arquivado' : 'Vendeu ou deu baixa?'}</h3>
      <p className="mt-1 text-base text-zinc-700">
        {veiculo.arquivado
          ? 'Ele não aparece na lista ativa nem nos avisos, mas o histórico continua guardado.'
          : 'Arquivar tira o veículo da lista ativa e dos avisos. O histórico continua guardado e você pode desarquivar quando quiser.'}
      </p>
      <button
        type="button"
        disabled={enviando}
        onClick={() => void executar(() => arquivar({ id: veiculo.id, arquivado: !veiculo.arquivado }))}
        className="mt-3 min-h-11 rounded-full border border-lev-destaque px-4 text-base font-semibold text-lev-destaque disabled:opacity-60"
      >
        {enviando ? 'Salvando…' : veiculo.arquivado ? 'Desarquivar' : 'Arquivar veículo'}
      </button>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </section>
  )
}
