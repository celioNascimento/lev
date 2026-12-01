import Link from 'next/link'
import { FormRenda } from '@/components/FormulariosSaude'

type Props = { renda: number | null; mesAtual: string }

// O conteúdo da folha "Configurar saúde financeira" (⋮): só a renda da casa. Os tetos moram na tela de Orçamentos.
// A tela da saúde fica só com leituras.
export function ConfiguracaoSaude({ renda, mesAtual }: Props) {
  return (
    <div className="mt-4 flex flex-col gap-6">
      <section aria-label="Renda da casa">
        <h3 className="mb-2 text-lg font-medium text-zinc-900">Renda da casa</h3>
        <FormRenda mesAtual={mesAtual} valorAtual={renda} />
      </section>

      <section aria-label="Tetos por categoria" className="border-t border-zinc-100 pt-5">
        <h3 className="text-lg font-medium text-zinc-900">Tetos por categoria</h3>
        <p className="mt-1 text-base text-zinc-600">Os tetos de categorias e subcategorias ficam na tela de Orçamentos, já sugeridos pela média dos meses anteriores.</p>
        <Link href="/contas/orcamentos" className="mt-3 inline-flex min-h-11 items-center font-semibold text-lev-destaque underline underline-offset-4">
          Abrir Orçamentos
        </Link>
      </section>
    </div>
  )
}
