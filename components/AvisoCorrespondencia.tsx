'use client'

import { ACOES_CONTAS_A_PAGAR, useCorrespondencia, type AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { Correspondencia } from '@/lib/financas/contas-a-pagar-extrato'
import { diaMes } from '@/lib/financas/fatura'
import { formatarReais } from '@/lib/financas/formatar'

const botaoPrincipal = 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white disabled:opacity-60'
const botaoSecundario = 'min-h-11 rounded-full border border-zinc-300 px-4 text-base font-semibold text-zinc-800 disabled:opacity-60'

// O aviso embaixo da conta quando o extrato trouxe uma saída parecida. Só sugere: nada muda sem o toque da pessoa.
export function AvisoCorrespondencia({ c, acoes = ACOES_CONTAS_A_PAGAR }: { c: Correspondencia; acoes?: AcoesContasAPagar }) {
  const r = useCorrespondencia(acoes)
  const saida = `${c.descricao} · ${formatarReais(c.valor)} em ${diaMes(c.dia)}`
  return (
    <div className="border-t border-amber-200 bg-amber-50 px-4 py-3">
      <p className="text-base text-zinc-900">
        {c.tipo === 'sugestao' ? 'Parece paga: ' : 'Parece o mesmo pagamento: '}
        <span className="font-medium">{saida}</span>
        {c.tipo === 'duplicidade' && <span className="block text-sm text-zinc-600">O extrato trouxe uma saída igual à que você marcou como paga em dinheiro.</span>}
      </p>
      <div className="mt-2 flex gap-2">
        {c.tipo === 'sugestao' ? (
          <>
            <button type="button" disabled={r.enviando} onClick={() => void r.confirmar(c)} className={botaoPrincipal}>Confirmar</button>
            <button type="button" disabled={r.enviando} onClick={() => void r.recusar(c)} className={botaoSecundario}>Não é essa</button>
          </>
        ) : (
          <>
            <button type="button" disabled={r.enviando} onClick={() => void r.ehOMesmo(c)} className={botaoPrincipal}>É o mesmo</button>
            <button type="button" disabled={r.enviando} onClick={() => void r.saoDois(c)} className={botaoSecundario}>São dois</button>
          </>
        )}
      </div>
      {c.tipo === 'duplicidade' && <p className="mt-1 text-sm text-zinc-600">“É o mesmo” usa o do extrato e apaga o gasto em dinheiro. “São dois” mantém os dois.</p>}
      {r.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{r.erro}</p>}
    </div>
  )
}
