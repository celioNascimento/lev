import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormOrcamentos } from '@/components/FormOrcamentos'
import type { LinhaGrupoOrcamento } from '@/lib/financas/orcamentos'

// Tela de Orçamentos: o teto mensal de cada categoria (e subcategoria), já sugerido pela média. Abre pelo ⋮ da Saúde.
export function PainelOrcamentos({ linhas }: { linhas: LinhaGrupoOrcamento[] }) {
  const comMedia = linhas.filter((l) => l.aberto).length
  return (
    <>
      <CabecalhoModulo rotulo="Orçamentos" voltar={{ href: '/contas/saude', rotulo: 'Saúde financeira' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-4">
        <p className="px-1 text-base text-zinc-700">
          {comMedia > 0
            ? 'Cada categoria com gasto nos meses anteriores já vem com o teto sugerido (a média, arredondada). Ajuste o que quiser e toque em Confirmar todos.'
            : 'Ainda não há meses completos de gastos para sugerir os tetos. Você já pode digitar os seus e confirmar.'}
        </p>
        <FormOrcamentos linhas={linhas} />
      </main>
    </>
  )
}
