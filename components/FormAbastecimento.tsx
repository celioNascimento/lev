'use client'

import { atualizarAbastecimentoAcao, registrarAbastecimentoAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormAbastecimento, type AcoesAbastecimento } from '@/hooks/useFormAbastecimento'
import type { Abastecimento } from '@/lib/veiculos/km'

const ACOES_REAIS: AcoesAbastecimento = { registrar: registrarAbastecimentoAcao, atualizar: atualizarAbastecimentoAcao }

// Registrar (ou corrigir) um abastecimento: data, litros (kWh no elétrico), km do painel e se encheu o tanque.
// O valor em reais não é pedido aqui: ele vem da compra ligada nas Contas (próxima entrega).
export function FormAbastecimento({ veiculoId, eletrico, hoje, abastecimento, acoes = ACOES_REAIS, aoSalvar }: { veiculoId: string; eletrico: boolean; hoje: string; abastecimento?: Abastecimento; acoes?: AcoesAbastecimento; aoSalvar?: () => void }) {
  const f = useFormAbastecimento({ veiculoId, hoje, abastecimento, acoes, aoSalvar })
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void f.enviar() }}
      className="flex flex-col gap-3"
    >
      <label className="block text-base text-zinc-800">
        Data
        <input type="date" value={f.data} max={hoje} onChange={(e) => f.setData(e.target.value)} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          {eletrico ? 'kWh' : 'Litros'}
          <input value={f.quantidade} onChange={(e) => f.setQuantidade(e.target.value)} inputMode="decimal" placeholder="38,5" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Km do painel
          <input value={f.km} onChange={(e) => f.setKm(e.target.value)} inputMode="numeric" placeholder="45.320" className={campo} />
        </label>
      </div>
      <label className="flex items-start gap-3 text-base text-zinc-800">
        <input type="checkbox" checked={f.tanqueCheio} onChange={(e) => f.setTanqueCheio(e.target.checked)} className="mt-1 size-5" />
        <span>
          {eletrico ? 'Carregou até 100%' : 'Encheu o tanque'}
          <span className="block text-sm text-zinc-600">
            {eletrico ? 'É assim que o Lev calcula o consumo: entre duas cargas completas.' : 'Marque quando completou o tanque até o topo. É assim que o Lev calcula o consumo: entre dois tanques cheios.'}
          </span>
        </span>
      </label>
      <Mensagem erro={f.erro} salvou={f.salvou && Boolean(abastecimento)} />
      <button type="submit" disabled={f.enviando} className={botao}>
        {f.enviando ? 'Salvando…' : abastecimento ? 'Salvar alterações' : 'Registrar abastecimento'}
      </button>
    </form>
  )
}
