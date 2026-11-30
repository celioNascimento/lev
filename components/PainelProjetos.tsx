import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { FormNovoProjeto } from '@/components/FormNovoProjeto'
import { formatarReais } from '@/lib/financas/formatar'
import { ROTULO_STATUS, ROTULO_TIPO, type Projeto } from '@/lib/projetos/tipos'

export type ProjetoNaLista = { projeto: Projeto; previsto: number; itens: number }

const cartao = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200'

// Lista de projetos da casa e o formulário para criar um novo. Só desenha; os dados vêm prontos.
export function PainelProjetos({ projetos }: { projetos: ProjetoNaLista[] }) {
  return (
    <>
      <CabecalhoAzul rotulo="Projetos e planejamento" />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <section aria-label="Seus projetos" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Seus projetos</h2>
          {projetos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Você ainda não tem projetos. Crie o primeiro logo abaixo, por exemplo uma reforma ou uma viagem.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {projetos.map(({ projeto, previsto, itens }) => (
                <li key={projeto.id} className="relative py-3">
                  <Link href={`/projetos/${projeto.id}`} className="block after:absolute after:inset-0">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-base text-zinc-900">
                        {projeto.nome}
                        <span className="block text-sm text-zinc-600">{ROTULO_TIPO[projeto.tipo]} · {ROTULO_STATUS[projeto.status]}</span>
                      </span>
                      <span className="whitespace-nowrap text-right text-base font-semibold tabular-nums text-zinc-900">
                        {formatarReais(previsto)}
                        <span className="block text-sm font-normal text-zinc-600">{itens === 1 ? '1 item' : `${itens} itens`}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Novo projeto" className={cartao}>
          <h2 className="mb-1 text-xl font-medium text-zinc-900">Novo projeto</h2>
          <p className="mb-4 text-base text-zinc-600">Depois de criar, você lista os itens e diz quanto pretende gastar em cada mês.</p>
          <FormNovoProjeto />
        </section>
      </main>
    </>
  )
}
