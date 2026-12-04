'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apagarVeiculoAcao } from '@/app/veiculos/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }

// Área perigosa, no fim das configurações do veículo: aqui fica a única forma de apagar o veículo inteiro.
// Pede confirmação antes e, ao apagar, volta para a lista de veículos. Arquivar é o caminho normal quando se vende.
export function ZonaPerigosaVeiculo({ veiculo, apagar = apagarVeiculoAcao }: { veiculo: { id: string; apelido: string }; apagar?: (id: string) => Promise<Resposta> }) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState(false)
  const { enviando, erro, enviar } = useEnvioSaude(apagar)
  return (
    <section aria-label="Zona de perigo" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-red-300">
      <h2 className="text-xl font-medium text-lev-vermelho">Zona de perigo</h2>
      <p className="mt-1 text-base text-zinc-700">
        Apagar o veículo leva junto todos os dados dele. Não dá para desfazer. As compras do banco e os lançamentos nas Contas não são tocados. Se o veículo foi vendido, prefira arquivar.
      </p>
      {confirmando ? (
        <div className="mt-3 rounded-xl bg-red-50 p-3">
          <p className="text-base text-red-900">Apagar “{veiculo.apelido}” de vez?</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={enviando}
              onClick={() => void enviar(veiculo.id).then((ok) => { if (ok) router.push('/veiculos') })}
              className="min-h-11 rounded-full bg-lev-vermelho px-4 text-base font-semibold text-white disabled:opacity-60"
            >
              {enviando ? 'Apagando…' : 'Sim, apagar o veículo'}
            </button>
            <button type="button" disabled={enviando} onClick={() => setConfirmando(false)} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não, manter</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmando(true)} className="mt-3 min-h-11 rounded-full border border-lev-vermelho px-4 text-base font-semibold text-lev-vermelho">
          Apagar veículo
        </button>
      )}
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </section>
  )
}
