import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CardConferencia } from '@/components/CardConferencia'
import { CardParesDuplicados } from '@/components/CardParesDuplicados'
import type { Alerta } from '@/lib/financas/conferencia'
import type { ParSuspeito } from '@/lib/financas/pares-manual-banco'

// Tela de Conferência: lançamentos à mão que o banco também trouxe, lançamentos repetidos, com sinal estranho, zerados, no futuro ou com pagamento de fatura sem par. Abre pelo ⋮ da Saúde e pelo ponto na aba Saúde.
export function PainelConferencia({ alertas, pares = [] }: { alertas: Alerta[]; pares?: ParSuspeito[] }) {
  return (
    <>
      <CabecalhoModulo rotulo="Conferência" voltar={{ href: '/contas/saude', rotulo: 'Saúde financeira' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-4">
        <p className="px-1 text-base text-zinc-700">O Levia olha os lançamentos dos últimos 3 meses e avisa o que pode estar errado e atrapalhar os números.</p>
        <CardParesDuplicados pares={pares} />
        <CardConferencia alertas={alertas} />
      </main>
    </>
  )
}
