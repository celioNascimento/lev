'use client'

import { apagarVencimentoAcao, corrigirVencimentoAcao, criarContaDoVencimentoAcao, renovarVencimentoAcao } from '@/app/veiculos/acoes'
import { botao, campo } from '@/components/camposForm'
import { useAcoesVencimento, type AcoesVencimento } from '@/hooks/useAcoesVencimento'
import { useAlternar } from '@/hooks/useAlternar'
import { formatarReais } from '@/lib/financas/formatar'
import { dataBR } from '@/lib/veiculos/formatar'
import { ROTULO_ESTADO_VENCIMENTO } from '@/lib/veiculos/vencimentos'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'

const ACOES_REAIS: AcoesVencimento = { renovar: renovarVencimentoAcao, corrigir: corrigirVencimentoAcao, criarConta: criarContaDoVencimentoAcao, apagar: apagarVencimentoAcao }
const textoBotao = 'min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque'
const COR = { vencido: 'bg-red-50 text-red-900', perto: 'bg-amber-50 text-amber-900', em_dia: 'bg-green-50 text-green-900', pago: 'bg-zinc-100 text-zinc-700' } as const

const TITULO = { renovar: 'Renovar: qual a nova data de vencimento?', corrigir: 'Corrigir a data de vencimento', conta: 'Criar conta a pagar: confirme a data e o valor' } as const

// Um vencimento (do veículo ou a CNH): nome, data, "vencido / perto / em dia / pago" e as ações: Renovar, Criar conta a pagar, Corrigir data, Apagar.
export function LinhaVencimento({ vencimento, acoes = ACOES_REAIS }: { vencimento: VencimentoVisto; acoes?: AcoesVencimento }) {
  const a = useAcoesVencimento({ vencimento, acoes })
  const historico = useAlternar()
  const v = vencimento
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">
          {v.nome}
          <span className="block text-sm text-zinc-600">Vence em {dataBR(v.venceEm)}</span>
        </span>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm ${COR[v.estado]}`}>{ROTULO_ESTADO_VENCIMENTO[v.estado]}</span>
      </div>
      {v.estado === 'pago' && v.valorPago !== null && v.pagoEm ? (
        <p className="mt-1 text-base text-zinc-800">Pago em {dataBR(v.pagoEm)}: {formatarReais(v.valorPago)}</p>
      ) : (
        <p className="mt-1 text-base text-zinc-800">{v.texto}</p>
      )}

      {a.modo === 'apagar' ? (
        <div className="mt-2 rounded-xl bg-red-50 p-3">
          <p className="text-base text-red-900">Apagar “{v.nome}”? O histórico de datas some; a conta a pagar e o pagamento continuam nas Contas.</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <button type="button" disabled={a.enviando} onClick={() => void a.confirmar()} className="min-h-11 rounded-full bg-lev-vermelho px-4 text-base font-semibold text-white disabled:opacity-60">{a.enviando ? 'Apagando…' : 'Sim, apagar'}</button>
            <button type="button" disabled={a.enviando} onClick={a.fechar} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não, manter</button>
          </div>
        </div>
      ) : a.modo ? (
        <form onSubmit={(e) => { e.preventDefault(); void a.confirmar() }} className="mt-2 flex flex-col gap-3 rounded-xl bg-zinc-50 p-3">
          <p className="text-base font-medium text-zinc-900">{TITULO[a.modo]}</p>
          <label className="block text-base text-zinc-800">
            {a.modo === 'conta' ? 'Vence em' : 'Data'}
            <input type="date" value={a.data} onChange={(e) => a.setData(e.target.value)} className={campo} />
          </label>
          {a.modo === 'conta' && (
            <label className="block text-base text-zinc-800">
              Valor estimado (R$)
              <input value={a.valor} onChange={(e) => a.setValor(e.target.value)} inputMode="decimal" placeholder="0,00" className={campo} />
            </label>
          )}
          {a.erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{a.erro}</p>}
          <button type="submit" disabled={a.enviando} className={botao}>{a.enviando ? 'Salvando…' : a.modo === 'renovar' ? 'Renovar' : a.modo === 'corrigir' ? 'Salvar data' : 'Criar conta a pagar'}</button>
          <button type="button" onClick={a.fechar} className={`${textoBotao} self-start`}>Cancelar</button>
        </form>
      ) : (
        <div className="mt-1 flex flex-wrap gap-1">
          <button type="button" onClick={() => a.abrir('renovar')} className={textoBotao}>Renovar</button>
          {!v.contaId && <button type="button" onClick={() => a.abrir('conta')} className={textoBotao}>Criar conta a pagar</button>}
          <button type="button" onClick={() => a.abrir('corrigir')} className={textoBotao}>Corrigir data</button>
          {v.anteriores.length > 0 && <button type="button" onClick={historico.alternar} aria-expanded={historico.aberto} className={textoBotao}>Histórico</button>}
          <button type="button" onClick={() => a.abrir('apagar')} className="min-h-11 rounded-full px-3 text-base text-lev-vermelho">Apagar</button>
        </div>
      )}
      {a.modo === null && a.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{a.erro}</p>}
      {historico.aberto && v.anteriores.length > 0 && (
        <p className="mt-1 text-sm text-zinc-600">Venceu antes em: {v.anteriores.map(dataBR).join(', ')}</p>
      )}
    </li>
  )
}
