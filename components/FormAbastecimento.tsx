'use client'

import { atualizarAbastecimentoAcao, registrarAbastecimentoAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormAbastecimento, type AcoesAbastecimento } from '@/hooks/useFormAbastecimento'
import { dataBR } from '@/lib/veiculos/formatar'
import { formatarReais } from '@/lib/financas/formatar'
import type { CompraLivre } from '@/lib/veiculos/gastos'
import type { Abastecimento } from '@/lib/veiculos/km'

const ACOES_REAIS: AcoesAbastecimento = { registrar: registrarAbastecimentoAcao, atualizar: atualizarAbastecimentoAcao }

// Registrar (ou corrigir) um abastecimento: data, litros (kWh no elétrico), km do painel e se encheu o tanque.
// O valor em reais é opcional e mora nas Contas: ao registrar, dá para não informar, lançar em dinheiro (vira um lançamento manual)
// ou ligar a uma compra que já está no banco ou cartão (`compras`). Ao editar, o dinheiro não muda.
export function FormAbastecimento({ veiculoId, eletrico, hoje, abastecimento, compras = [], acoes = ACOES_REAIS, aoSalvar }: { veiculoId: string; eletrico: boolean; hoje: string; abastecimento?: Abastecimento; compras?: CompraLivre[]; acoes?: AcoesAbastecimento; aoSalvar?: () => void }) {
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
            {eletrico ? 'É assim que o Levia calcula o consumo: entre duas cargas completas.' : 'Marque quando completou o tanque até o topo. É assim que o Levia calcula o consumo: entre dois tanques cheios.'}
          </span>
        </span>
      </label>
      {!abastecimento && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base text-zinc-800">Como pagou? (opcional)</legend>
          <label className="flex items-center gap-3 text-base text-zinc-800">
            <input type="radio" name="forma" checked={f.forma === 'nenhum'} onChange={() => f.setForma('nenhum')} className="size-5" />
            Não informar o valor
          </label>
          <label className="flex items-center gap-3 text-base text-zinc-800">
            <input type="radio" name="forma" checked={f.forma === 'dinheiro'} onChange={() => f.setForma('dinheiro')} className="size-5" />
            Dinheiro ou outro (ainda não está no banco)
          </label>
          {compras.length > 0 && (
            <label className="flex items-center gap-3 text-base text-zinc-800">
              <input type="radio" name="forma" checked={f.forma === 'banco'} onChange={() => f.setForma('banco')} className="size-5" />
              Já está no banco ou cartão
            </label>
          )}
          {f.forma === 'dinheiro' && (
            <label className="block text-base text-zinc-800">
              Valor pago (R$)
              <input value={f.valor} onChange={(e) => f.setValor(e.target.value)} inputMode="decimal" placeholder="250,00" className={campo} />
            </label>
          )}
          {f.forma === 'banco' && (
            <label className="block text-base text-zinc-800">
              Qual compra?
              <select value={f.transacaoId} onChange={(e) => f.setTransacaoId(e.target.value)} className={campo}>
                <option value="">Escolha a compra</option>
                {compras.map((c) => <option key={c.id} value={c.id}>{dataBR(c.data.slice(0, 10))} · {c.descricao} · {formatarReais(c.valor)}</option>)}
              </select>
            </label>
          )}
        </fieldset>
      )}
      <Mensagem erro={f.erro} salvou={f.salvou && Boolean(abastecimento)} />
      <button type="submit" disabled={f.enviando} className={botao}>
        {f.enviando ? 'Salvando…' : abastecimento ? 'Salvar alterações' : 'Registrar abastecimento'}
      </button>
    </form>
  )
}
