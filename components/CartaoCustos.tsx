'use client'

import { FormLancarGasto } from '@/components/FormLancarGasto'
import { MarcarVeiculo, type OpcaoVeiculo } from '@/components/MarcarVeiculo'
import { useAlternar } from '@/hooks/useAlternar'
import { formatarReais } from '@/lib/financas/formatar'
import { dataBR } from '@/lib/veiculos/formatar'
import { ROTULO_TIPO_GASTO, type TipoGasto } from '@/lib/veiculos/gastos'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export type CompraDoCartao = { id: string; descricao: string; data: string; valor: number; tipo: TipoGasto; foraDaMedia: boolean; parcelada: boolean; gastoId: string }
export type ResumoCustos = {
  mes: number
  ano: number
  // Custo por km do mês e do ano; null = sem km rodado nesse período.
  porKmMes: number | null
  porKmAno: number | null
  porTipo: { tipo: TipoGasto; valor: number }[]
  gastosDesdeCompra: number
  valorCompra: number | null
  totalDesdeCompra: number | null
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-base text-zinc-600">{rotulo}</dt>
      <dd className="text-right text-base text-zinc-900">{valor}</dd>
    </div>
  )
}

const porKm = (v: number | null) => (v === null ? 'Sem dados' : `${formatarReais(v)}/km`)

// Quanto o veículo custa: mês, ano, por km, por tipo e "Desde a compra" (valor de compra em linha separada). Também lança gasto à mão
// e lista as últimas compras ligadas ao veículo (tocar para mudar o tipo ou tirar do veículo).
export function CartaoCustos({ veiculoId, hoje, resumo, compras, opcoes, inicialAberto = false }: { veiculoId: string; hoje: string; resumo: ResumoCustos; compras: CompraDoCartao[]; opcoes: OpcaoVeiculo[]; inicialAberto?: boolean }) {
  const form = useAlternar(inicialAberto)
  return (
    <section aria-label="Custos" className={cartao}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Custos</h2>
        <button
          type="button"
          onClick={form.alternar}
          aria-expanded={form.aberto}
          className={form.aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'}
        >
          {form.aberto ? 'Cancelar' : '+ Lançar gasto'}
        </button>
      </div>
      {form.aberto && <div className="mt-3"><FormLancarGasto veiculoId={veiculoId} hoje={hoje} aoSalvar={form.fechar} /></div>}

      <dl className="mt-2 divide-y divide-zinc-100">
        <Linha rotulo="Gasto no mês" valor={formatarReais(resumo.mes)} />
        <Linha rotulo="Gasto no ano" valor={formatarReais(resumo.ano)} />
        <Linha rotulo="Custo por km (mês)" valor={porKm(resumo.porKmMes)} />
        <Linha rotulo="Custo por km (ano)" valor={porKm(resumo.porKmAno)} />
      </dl>

      {resumo.porTipo.length > 0 && (
        <>
          <h3 className="mt-4 text-base font-medium text-zinc-900">No ano, por tipo</h3>
          <dl className="divide-y divide-zinc-100">{resumo.porTipo.map((t) => <Linha key={t.tipo} rotulo={ROTULO_TIPO_GASTO[t.tipo]} valor={formatarReais(t.valor)} />)}</dl>
        </>
      )}

      <h3 className="mt-4 text-base font-medium text-zinc-900">Desde a compra</h3>
      <dl className="divide-y divide-zinc-100">
        {resumo.valorCompra !== null && <Linha rotulo="Valor da compra" valor={formatarReais(resumo.valorCompra)} />}
        <Linha rotulo="Gastos com o veículo" valor={formatarReais(resumo.gastosDesdeCompra)} />
        {resumo.totalDesdeCompra !== null && <Linha rotulo="Total" valor={formatarReais(resumo.totalDesdeCompra)} />}
      </dl>

      {compras.length === 0 ? (
        <p className="mt-3 text-base text-zinc-600">Nenhum gasto ligado ainda. Em Contas, toque em “É de um veículo?” numa compra, ou lance um gasto aqui.</p>
      ) : (
        <>
          <h3 className="mt-4 text-base font-medium text-zinc-900">Últimos gastos</h3>
          <ul className="divide-y divide-zinc-100">
            {compras.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-base text-zinc-900">{c.descricao}</p>
                  <p className="text-sm text-zinc-600">{dataBR(c.data.slice(0, 10))} · {ROTULO_TIPO_GASTO[c.tipo]}{c.foraDaMedia ? ' · fora da média' : ''}</p>
                  <MarcarVeiculo linha={{ id: c.id, descricao: c.descricao, veiculo: { veiculoId, tipo: c.tipo, foraDaMedia: c.foraDaMedia, gastoId: c.gastoId }, parcelada: c.parcelada }} opcoes={opcoes} />
                </div>
                <span className="shrink-0 text-base text-zinc-900">{formatarReais(c.valor)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
