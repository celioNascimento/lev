'use client'

import { useState } from 'react'
import { completarAbastecimentoAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormCompletar, type AcoesCompletar } from '@/hooks/useFormCompletar'
import { formatarReais } from '@/lib/financas/formatar'
import { dataBR } from '@/lib/veiculos/formatar'

const ACOES_REAIS: AcoesCompletar = { completar: completarAbastecimentoAcao }
const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export type CompraParaCompletar = { gastoId: string; descricao: string; data: string; valor: number }

function Completar({ veiculoId, compra, eletrico, hoje, acoes }: { veiculoId: string; compra: CompraParaCompletar; eletrico: boolean; hoje: string; acoes: AcoesCompletar }) {
  const f = useFormCompletar({ gastoId: compra.gastoId, veiculoId, dataCompra: compra.data.slice(0, 10), acoes })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="mt-3 flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          {eletrico ? 'kWh' : 'Litros'}
          <input value={f.quantidade} onChange={(e) => f.setQuantidade(e.target.value)} inputMode="decimal" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Km do painel
          <input value={f.km} onChange={(e) => f.setKm(e.target.value)} inputMode="numeric" className={campo} />
        </label>
      </div>
      <label className="block text-base text-zinc-800">
        Data
        <input type="date" value={f.data} max={hoje} onChange={(e) => f.setData(e.target.value)} className={campo} />
      </label>
      <label className="flex items-start gap-3 text-base text-zinc-800">
        <input type="checkbox" checked={f.tanqueCheio} onChange={(e) => f.setTanqueCheio(e.target.checked)} className="mt-1 size-5" />
        <span>{eletrico ? 'Carregou até 100%' : 'Encheu o tanque'}</span>
      </label>
      <Mensagem erro={f.erro} salvou={false} />
      <button type="submit" disabled={f.enviando} className={botao}>{f.enviando ? 'Salvando…' : 'Completar abastecimento'}</button>
    </form>
  )
}

// Compras de combustível que já estão ligadas ao veículo (pelas Contas) mas ainda não têm litros e km: tocar abre o formulário.
export function CartaoParaCompletar({ veiculoId, compras, eletrico, hoje, acoes = ACOES_REAIS }: { veiculoId: string; compras: CompraParaCompletar[]; eletrico: boolean; hoje: string; acoes?: AcoesCompletar }) {
  const [aberta, setAberta] = useState<string | null>(null)
  if (compras.length === 0) return null
  return (
    <section aria-label="Para completar" className={cartao}>
      <h2 className="text-xl font-medium text-zinc-900">Para completar</h2>
      <p className="mt-1 text-base text-zinc-600">Compras de combustível sem {eletrico ? 'kWh' : 'litros'} e km. Complete para o Levia calcular o consumo.</p>
      <ul className="mt-2 divide-y divide-zinc-100">
        {compras.map((c) => (
          <li key={c.gastoId} className="py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-base text-zinc-900">{c.descricao}</p>
                <p className="text-sm text-zinc-600">{dataBR(c.data.slice(0, 10))} · {formatarReais(c.valor)}</p>
              </div>
              <button type="button" aria-expanded={aberta === c.gastoId} onClick={() => setAberta(aberta === c.gastoId ? null : c.gastoId)} className="min-h-11 shrink-0 rounded-full px-3 text-base font-semibold text-lev-destaque">
                {aberta === c.gastoId ? 'Cancelar' : 'Completar'}
              </button>
            </div>
            {aberta === c.gastoId && <Completar veiculoId={veiculoId} compra={c} eletrico={eletrico} hoje={hoje} acoes={acoes} />}
          </li>
        ))}
      </ul>
    </section>
  )
}
