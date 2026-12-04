'use client'

import { lancarGastoVeiculoAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormLancarGasto, type AcoesLancarGasto } from '@/hooks/useFormLancarGasto'
import { ehTipoGasto, ROTULO_TIPO_GASTO, TIPOS_GASTO } from '@/lib/veiculos/gastos'

const ACOES_REAIS: AcoesLancarGasto = { lancar: lancarGastoVeiculoAcao }

// "Lançar gasto": para o que não passou pelo banco ou cartão (dinheiro, Pix de outra conta). Vira um lançamento manual em Contas,
// na categoria Carro e transporte, já ligado ao veículo.
export function FormLancarGasto({ veiculoId, hoje, acoes = ACOES_REAIS, aoSalvar }: { veiculoId: string; hoje: string; acoes?: AcoesLancarGasto; aoSalvar?: () => void }) {
  const f = useFormLancarGasto({ veiculoId, hoje, acoes, aoSalvar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="flex flex-col gap-3">
      <label className="block text-base text-zinc-800">
        Tipo de gasto
        <select value={f.tipo} onChange={(e) => ehTipoGasto(e.target.value) && f.setTipo(e.target.value)} className={campo}>
          {TIPOS_GASTO.map((t) => <option key={t} value={t}>{ROTULO_TIPO_GASTO[t]}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Valor (R$)
          <input value={f.valor} onChange={(e) => f.setValor(e.target.value)} inputMode="decimal" placeholder="250,00" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Data
          <input type="date" value={f.data} max={hoje} onChange={(e) => f.setData(e.target.value)} className={campo} />
        </label>
      </div>
      <label className="block text-base text-zinc-800">
        Descrição (opcional)
        <input value={f.descricao} onChange={(e) => f.setDescricao(e.target.value)} maxLength={80} placeholder="Troca de óleo na oficina" className={campo} />
      </label>
      <label className="flex items-start gap-3 text-base text-zinc-800">
        <input type="checkbox" checked={f.fora} onChange={(e) => f.setFora(e.target.checked)} className="mt-1 size-5" />
        <span>Fora da média<span className="block text-sm text-zinc-600">Para gastos que não se repetem todo mês.</span></span>
      </label>
      <Mensagem erro={f.erro} salvou={false} />
      <button type="submit" disabled={f.enviando} className={botao}>{f.enviando ? 'Salvando…' : 'Lançar gasto'}</button>
    </form>
  )
}
