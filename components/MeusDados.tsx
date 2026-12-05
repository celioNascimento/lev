import { Download } from 'lucide-react'
import type { ResumoPorGrupo } from '@/services/meus-dados'

type Props = { resumo: ResumoPorGrupo[]; avisos: string[] }

// O que o Levia guarda sobre a pessoa (resumo por assunto) e o botão que baixa a cópia completa.
export function MeusDados({ resumo, avisos }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="O que o Levia guarda" className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4">
        <h2 className="text-base font-semibold text-zinc-900">O que o Levia guarda sobre você</h2>
        {resumo.length === 0 ? (
          <p className="text-sm text-zinc-600">Ainda não há registros.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {resumo.map((r) => (
              <li key={r.grupo} className="flex items-baseline justify-between gap-4 text-sm text-zinc-700">
                <span>{r.rotulo}</span>
                <span className="tabular-nums text-zinc-900">{r.total}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <a href="/api/meus-dados" download className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-lev-destaque px-5 text-base font-medium text-white">
        <Download aria-hidden className="h-5 w-5" />
        Baixar meus dados
      </a>
      <section aria-label="O que não entra no arquivo" className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-zinc-900">O que não entra no arquivo</h2>
        <ul className="flex flex-col gap-2 text-sm text-zinc-600">
          {avisos.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
