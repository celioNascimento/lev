'use client'

import { registrarServicoAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormServico, type AcoesServico } from '@/hooks/useFormServico'
import { formatarReais } from '@/lib/financas/formatar'
import { dataBR } from '@/lib/veiculos/formatar'
import type { CompraLivre } from '@/lib/veiculos/gastos'
import type { PlanoVisto } from '@/lib/veiculos/manutencao-tela'

const ACOES_REAIS: AcoesServico = { registrar: registrarServicoAcao }

// Registrar um serviço feito: quais itens (da lista), um serviço avulso, data, km do painel (obrigatório) e, se quiser, o valor.
// O valor mora nas Contas: dinheiro cria um lançamento manual; "já está no banco ou cartão" liga a uma compra que já existe.
export function FormServico({ veiculoId, hoje, planos, compras = [], acoes = ACOES_REAIS, aoSalvar }: { veiculoId: string; hoje: string; planos: PlanoVisto[]; compras?: CompraLivre[]; acoes?: AcoesServico; aoSalvar?: () => void }) {
  const f = useFormServico({ veiculoId, hoje, acoes, aoSalvar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="flex flex-col gap-3">
      {planos.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-base text-zinc-800">O que foi feito?</legend>
          {planos.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-3 text-base text-zinc-800">
              <input type="checkbox" checked={f.planoIds.includes(p.id)} onChange={() => f.alternarItem(p.id)} className="size-5" />
              {p.nome}
            </label>
          ))}
        </fieldset>
      )}
      <label className="block text-base text-zinc-800">
        Outro serviço (opcional)
        <input value={f.avulso} onChange={(e) => f.setAvulso(e.target.value)} maxLength={80} placeholder="Alinhamento e balanceamento" className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Data
          <input type="date" value={f.data} max={hoje} onChange={(e) => f.setData(e.target.value)} className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Km do painel
          <input value={f.km} onChange={(e) => f.setKm(e.target.value)} inputMode="numeric" placeholder="45.320" className={campo} />
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-base text-zinc-800">Como pagou? (opcional)</legend>
        <label className="flex items-center gap-3 text-base text-zinc-800">
          <input type="radio" name="forma-servico" checked={f.forma === 'nenhum'} onChange={() => f.setForma('nenhum')} className="size-5" />
          Não informar o valor
        </label>
        <label className="flex items-center gap-3 text-base text-zinc-800">
          <input type="radio" name="forma-servico" checked={f.forma === 'dinheiro'} onChange={() => f.setForma('dinheiro')} className="size-5" />
          Dinheiro ou outro (ainda não está no banco)
        </label>
        {compras.length > 0 && (
          <label className="flex items-center gap-3 text-base text-zinc-800">
            <input type="radio" name="forma-servico" checked={f.forma === 'banco'} onChange={() => f.setForma('banco')} className="size-5" />
            Já está no banco ou cartão
          </label>
        )}
        {f.forma === 'dinheiro' && (
          <label className="block text-base text-zinc-800">
            Valor pago (R$)
            <input value={f.valor} onChange={(e) => f.setValor(e.target.value)} inputMode="decimal" placeholder="350,00" className={campo} />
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
      <Mensagem erro={f.erro} salvou={false} />
      <button type="submit" disabled={f.enviando} className={botao}>{f.enviando ? 'Salvando…' : 'Registrar serviço'}</button>
    </form>
  )
}
