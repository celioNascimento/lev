'use client'

import { Folha } from '@/components/Folha'
import { campo } from '@/components/camposForm'
import { ACOES_CONTAS_A_PAGAR, usePagarConta, type AcoesContasAPagar } from '@/hooks/useContasAPagar'
import { formatarReais } from '@/lib/financas/formatar'

type Props = {
  conta: { contaId: string; nome: string; competencia: string; valorEstimado: number }
  manuais: { id: string; nome: string }[]
  hoje: string
  fechar: () => void
  acoes?: AcoesContasAPagar
}

// Marcar como paga: o valor real (em branco vale o valor deste mês: o ajustado ou o estimado), o dia e como foi pago.
export function FolhaPagarConta({ conta, manuais, hoje, fechar, acoes = ACOES_CONTAS_A_PAGAR }: Props) {
  const { valor, setValor, data, setData, contaManualId, setContaManualId, enviando, erro, pagar } = usePagarConta(acoes, manuais, hoje, fechar)
  return (
    <Folha titulo={`Pagar ${conta.nome}`} fechar={fechar}>
      <div className="mt-3 flex flex-col gap-3">
        <label className="block text-base text-zinc-800">
          Valor pago (R$)
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder={formatarReais(conta.valorEstimado).replace('R$', '').trim()} className={campo} />
          <span className="mt-1 block text-sm text-zinc-600">Em branco vale {formatarReais(conta.valorEstimado)}.</span>
        </label>
        <label className="block text-base text-zinc-800">
          Dia do pagamento
          <input type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} className={campo} />
        </label>
        {manuais.length > 1 && (
          <label className="block text-base text-zinc-800">
            Conta do dinheiro
            <select value={contaManualId} onChange={(e) => setContaManualId(e.target.value)} className={campo}>
              {manuais.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </label>
        )}
        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
        <button type="button" disabled={enviando} onClick={() => void pagar(conta.contaId, conta.competencia, 'banco')} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
          {enviando ? 'Salvando…' : 'Pago pelo banco'}
        </button>
        <p className="-mt-2 px-1 text-sm text-zinc-600">Só marca como paga. O gasto vem do extrato.</p>
        <button type="button" disabled={enviando} onClick={() => void pagar(conta.contaId, conta.competencia, 'dinheiro')} className="rounded-full border border-lev-azul px-5 py-3 text-base font-semibold text-lev-destaque disabled:opacity-60">
          Pago em dinheiro ou fora do banco
        </button>
        <p className="-mt-2 px-1 text-sm text-zinc-600">Marca como paga e lança o gasto, com a categoria da conta.</p>
      </div>
    </Folha>
  )
}
