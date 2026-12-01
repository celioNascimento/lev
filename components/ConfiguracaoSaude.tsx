import { BotaoRemoverTeto, FormOrcamento, FormRenda } from '@/components/FormulariosSaude'
import { formatarReais } from '@/lib/financas/formatar'
import type { LinhaOrcamento, MediaDoGrupo } from '@/lib/financas/saude'

type Props = { renda: number | null; mesAtual: string; orcamentos: LinhaOrcamento[]; grupos: string[]; medias: Record<string, MediaDoGrupo> }

// O conteúdo da folha "Configurar saúde financeira" (⋮): renda da casa e tetos por categoria, com a média dos meses anteriores como sugestão.
// A tela da saúde fica só com leituras.
export function ConfiguracaoSaude({ renda, mesAtual, orcamentos, grupos, medias }: Props) {
  return (
    <div className="mt-4 flex flex-col gap-6">
      <section aria-label="Renda da casa">
        <h3 className="mb-2 text-lg font-medium text-zinc-900">Renda da casa</h3>
        <FormRenda mesAtual={mesAtual} valorAtual={renda} />
      </section>

      <section aria-label="Tetos por categoria" className="border-t border-zinc-100 pt-5">
        <h3 className="text-lg font-medium text-zinc-900">Tetos por categoria</h3>
        {orcamentos.length === 0 ? (
          <p className="mt-1 text-base text-zinc-600">Nenhum teto definido ainda.</p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-100">
            {orcamentos.map((o) => (
              <li key={o.grupo} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-base text-zinc-900">{o.grupo}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-base font-semibold tabular-nums text-zinc-900">{formatarReais(o.teto)}</span>
                  <BotaoRemoverTeto grupo={o.grupo} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <FormOrcamento grupos={grupos} medias={medias} />
      </section>
    </div>
  )
}
