import type { PainelInvestimentos } from '@/lib/financas/investimentos'

// Explica, sob o trio, por que Aplicado e Lucro podem não bater com o Total: só contam as aplicações em que o banco informa o valor aplicado.
// Some quando todas informam.
export function NotaAplicado({ painel }: { painel: PainelInvestimentos }) {
  if (painel.semValor.quantidade === 0) return null
  const n = painel.comValor.quantidade
  const quem = n === 0 ? 'Nenhuma aplicação aqui informa' : n === 1 ? 'Só 1 aplicação informa' : `Só ${n} aplicações informam`
  return (
    <p className="mt-3 text-sm text-zinc-600">
      {quem} o valor aplicado pelo banco; Aplicado e Lucro contam só {n === 0 ? 'elas, por isso ficam zerados' : 'elas'}. Nas outras (fundos e ações, por exemplo) o lucro não dá para calcular.
    </p>
  )
}
