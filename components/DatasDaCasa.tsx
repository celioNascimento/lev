import { FormCasamento } from '@/components/FormDataDaFamilia'
import { anosNaProxima, descreverData, diasAte, type DataDaFamilia } from '@/lib/familia/datas'

type Props = { casamento: DataDaFamilia | null; hoje: string }

// Datas da casa (hoje só o aniversário de casamento). Só adultos veem esta tela e esta data.
export function DatasDaCasa({ casamento, hoje }: Props) {
  const faltam = casamento ? diasAte(casamento, hoje) : null
  const anos = casamento ? anosNaProxima(casamento, hoje) : null
  return (
    <section aria-label="Datas da casa" className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-medium text-zinc-600">Aniversário de casamento</h2>
      <div className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200">
        <p className="text-base text-zinc-900">
          {casamento ? descreverData(casamento, null) : 'Ainda não informado.'}
          {faltam === 0 ? ' · é hoje' : faltam !== null ? ` · faltam ${faltam} ${faltam === 1 ? 'dia' : 'dias'}${anos !== null ? ` para ${anos} anos` : ''}` : ''}
        </p>
        <FormCasamento dataAtual={casamento} />
      </div>
    </section>
  )
}
