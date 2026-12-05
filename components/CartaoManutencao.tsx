'use client'

import { FormItensManutencao } from '@/components/FormItensManutencao'
import { FormServico } from '@/components/FormServico'
import { LinhaPlano } from '@/components/LinhaPlano'
import { LinhaServico } from '@/components/LinhaServico'
import { useAlternar } from '@/hooks/useAlternar'
import type { CompraLivre } from '@/lib/veiculos/gastos'
import type { ManutencaoDaTela } from '@/lib/veiculos/manutencao-tela'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'
const botaoCheio = 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'
const botaoTexto = 'min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque'

// Manutenção do veículo: os itens (com "está na hora?"), registrar serviço e o histórico. Sem itens, oferece a lista sugerida para confirmar.
export function CartaoManutencao({ veiculoId, hoje, manutencao, compras = [], inicialAberto = false }: { veiculoId: string; hoje: string; manutencao: ManutencaoDaTela; compras?: CompraLivre[]; inicialAberto?: boolean }) {
  const servico = useAlternar(inicialAberto)
  const itens = useAlternar()
  const { planos, servicos, sugestoes, atencao } = manutencao
  return (
    <section aria-label="Manutenção" className={cartao}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">
          Manutenção
          {atencao > 0 && <span className="ml-2 rounded-full bg-amber-50 px-3 py-1 text-sm font-normal text-amber-900">{atencao} {atencao === 1 ? 'pede atenção' : 'pedem atenção'}</span>}
        </h2>
        <button type="button" onClick={servico.alternar} aria-expanded={servico.aberto} className={servico.aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : botaoCheio}>
          {servico.aberto ? 'Cancelar' : '+ Registrar serviço'}
        </button>
      </div>
      {servico.aberto && <div className="mt-3"><FormServico veiculoId={veiculoId} hoje={hoje} planos={planos} compras={compras} aoSalvar={servico.fechar} /></div>}

      {planos.length === 0 && !itens.aberto ? (
        <div className="mt-2">
          <p className="text-base text-zinc-600">Escolha os itens que o Levia deve acompanhar (óleo, pneus, freios...). Eu sugiro uma lista e você confirma.</p>
          <button type="button" onClick={itens.abrir} className={`${botaoCheio} mt-2`}>Escolher itens</button>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-100">
          {planos.map((p) => <LinhaPlano key={p.id} veiculoId={veiculoId} plano={p} />)}
        </ul>
      )}

      {planos.length > 0 && !itens.aberto && (
        <button type="button" onClick={itens.abrir} className={botaoTexto}>+ Adicionar item</button>
      )}
      {itens.aberto && (
        <div className="mt-3">
          <h3 className="text-base font-medium text-zinc-900">Confirmar itens</h3>
          <div className="mt-2"><FormItensManutencao veiculoId={veiculoId} sugestoes={sugestoes} aoSalvar={itens.fechar} /></div>
          <button type="button" onClick={itens.fechar} className={botaoTexto}>Cancelar</button>
        </div>
      )}

      {servicos.length > 0 && (
        <>
          <h3 className="mt-4 text-base font-medium text-zinc-900">Serviços feitos</h3>
          <ul className="divide-y divide-zinc-100">
            {servicos.map((s) => <LinhaServico key={s.servicoId} veiculoId={veiculoId} servico={s} />)}
          </ul>
        </>
      )}
    </section>
  )
}
