'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { desmarcarCompraVeiculoAcao, marcarCompraVeiculoAcao } from '@/app/veiculos/acoes'
import { botao, campo } from '@/components/camposForm'
import { useAlternar } from '@/hooks/useAlternar'
import { useMarcarVeiculo, type AcoesVeiculo } from '@/hooks/useMarcarVeiculo'
import { ehTipoGasto, ROTULO_TIPO_GASTO, TIPOS_GASTO, tipoSugerido, type MarcaVeiculo, type TipoGasto } from '@/lib/veiculos/gastos'

export type OpcaoVeiculo = { id: string; apelido: string }
export type LinhaDeVeiculo = { id: string; descricao: string; veiculo: MarcaVeiculo | null; parcelada: boolean; sub?: string | null }
type Props = { linha: LinhaDeVeiculo; opcoes: OpcaoVeiculo[]; acoes?: AcoesVeiculo }

const ACOES_REAIS: AcoesVeiculo = {
  marcar: (d) => marcarCompraVeiculoAcao(d),
  desmarcar: (d) => desmarcarCompraVeiculoAcao(d),
}

// "Essa compra é de um veículo?": liga a compra a um veículo, diz que tipo de gasto é e se fica fora da média, ou tira dele.
export function MarcarVeiculo({ linha, opcoes, acoes = ACOES_REAIS }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const titulo = useId()
  const atual = linha.veiculo
  const [veiculoId, setVeiculoId] = useState(atual?.veiculoId ?? opcoes[0]?.id ?? '')
  const [tipo, setTipo] = useState<TipoGasto>(atual?.tipo ?? tipoSugerido({ sub: linha.sub ?? null, descricao: linha.descricao }))
  const [fora, setFora] = useState(atual?.foraDaMedia ?? false)
  const [todas, setTodas] = useState(linha.parcelada)
  const m = useMarcarVeiculo(linha.id, acoes, fechar)

  const marcadoEm = atual ? opcoes.find((o) => o.id === atual.veiculoId) : undefined
  // Marcada num veículo que não aparece mais na lista (arquivado): ainda dá para tirar a marca.
  if (opcoes.length === 0 && !atual) return null

  return (
    <>
      <button type="button" onClick={abrir} className="min-h-9 rounded-lg text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4">
        {atual ? `Veículo: ${marcadoEm?.apelido ?? 'outro'}` : 'É de um veículo?'}
        <span className="sr-only"> em {linha.descricao}</span>
      </button>

      {aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id={titulo} className="text-xl font-medium text-zinc-900">{atual ? 'Compra do veículo' : 'Essa compra é de um veículo?'}</h2>
            <p className="mt-1 truncate text-base text-zinc-600">{linha.descricao}</p>

            {opcoes.length === 0 ? (
              <p className="mt-4 text-base text-zinc-600">Não há veículo ativo. Cadastre um em <Link href="/veiculos" className="font-semibold text-lev-destaque underline">Veículos</Link>.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                <label className="block text-base text-zinc-800">
                  Veículo
                  <select value={veiculoId} onChange={(e) => setVeiculoId(e.target.value)} className={campo}>
                    {opcoes.map((o) => <option key={o.id} value={o.id}>{o.apelido}</option>)}
                  </select>
                </label>
                <label className="block text-base text-zinc-800">
                  Tipo de gasto
                  <select value={tipo} onChange={(e) => ehTipoGasto(e.target.value) && setTipo(e.target.value)} className={campo}>
                    {TIPOS_GASTO.map((t) => <option key={t} value={t}>{ROTULO_TIPO_GASTO[t]}</option>)}
                  </select>
                </label>
                <label className="flex items-start gap-3 text-base text-zinc-800">
                  <input type="checkbox" checked={fora} onChange={(e) => setFora(e.target.checked)} className="mt-1 size-5" />
                  <span>Fora da média<span className="block text-sm text-zinc-600">Para gastos que não se repetem todo mês (seguro anual, uma reforma). Continua nos totais do mês.</span></span>
                </label>
                {linha.parcelada && (
                  <label className="flex items-start gap-3 text-base text-zinc-800">
                    <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} className="mt-1 size-5" />
                    <span>Valer para todas as parcelas desta compra<span className="block text-sm text-zinc-600">As parcelas que o banco ainda vai trazer também entram no veículo.</span></span>
                  </label>
                )}
              </div>
            )}

            {m.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{m.erro}</p>}

            <div className="mt-5 flex flex-col gap-2">
              {opcoes.length > 0 && (
                <button type="button" disabled={m.enviando || !veiculoId} onClick={() => void m.marcar(veiculoId, tipo, fora, linha.parcelada && todas)} className={botao}>
                  {m.enviando ? 'Salvando…' : atual ? 'Salvar' : 'Marcar como do veículo'}
                </button>
              )}
              {atual && (
                <button type="button" disabled={m.enviando} onClick={() => void m.desmarcar()} className="min-h-12 rounded-full px-5 py-3 text-base font-semibold text-lev-destaque ring-1 ring-lev-azul disabled:opacity-60">
                  Tirar do veículo
                </button>
              )}
              <button type="button" onClick={() => { m.limparErro(); fechar() }} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
