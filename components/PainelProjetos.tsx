import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { NovoProjeto } from '@/components/NovoProjeto'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { formatarReais } from '@/lib/financas/formatar'
import { ACOES_LISTA_PROJETOS } from '@/lib/menu-lev'
import { separarProjetos } from '@/lib/projetos/agrupar'
import { ROTULO_STATUS, ROTULO_TIPO, type Projeto } from '@/lib/projetos/tipos'

export type ProjetoNaLista = { projeto: Projeto; previsto: number; itens: number }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

function LinhaProjeto({ projeto, previsto, itens }: ProjetoNaLista) {
  return (
    <li className="relative py-3">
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
  )
}

// Lista de projetos da casa (os encerrados ficam recolhidos) e o botão para criar um novo. Só desenha; os dados vêm prontos.
export function PainelProjetos({ projetos, abrirNovo = false }: { projetos: ProjetoNaLista[]; abrirNovo?: boolean }) {
  const { ativos, encerrados } = separarProjetos(projetos)
  return (
    <>
      <CabecalhoModulo rotulo="Projetos" modulo="projetos" acoes={ACOES_LISTA_PROJETOS} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <NovoProjeto key={String(abrirNovo)} inicialAberto={projetos.length === 0 || abrirNovo} />

        <section aria-label="Seus projetos" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Seus projetos</h2>
          {projetos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Você ainda não tem projetos. Crie o primeiro acima, por exemplo uma reforma ou uma viagem.</p>
          ) : ativos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhum projeto em andamento. Os encerrados estão logo abaixo.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">{ativos.map((p) => <LinhaProjeto key={p.projeto.id} {...p} />)}</ul>
          )}
        </section>

        {encerrados.length > 0 && (
          <SecaoRecolhivel titulo={`Concluídos e cancelados (${encerrados.length})`} rotulo="Concluídos e cancelados" inicialAberta={false}>
            <ul className="mt-2 divide-y divide-zinc-100">{encerrados.map((p) => <LinhaProjeto key={p.projeto.id} {...p} />)}</ul>
          </SecaoRecolhivel>
        )}
      </main>
    </>
  )
}
