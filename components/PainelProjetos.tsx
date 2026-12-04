import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaDeCards } from '@/components/ListaDeCards'
import { NovoProjeto } from '@/components/NovoProjeto'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { ACOES_LISTA_PROJETOS } from '@/lib/menu-lev'
import { separarProjetos } from '@/lib/projetos/agrupar'
import { itemDeProjeto } from '@/lib/projetos/lista'
import type { Projeto } from '@/lib/projetos/tipos'

export type ProjetoNaLista = { projeto: Projeto; previsto: number; itens: number }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// Lista de projetos da casa (os encerrados ficam recolhidos) e o botão para criar um novo. Só desenha; os dados vêm prontos.
export function PainelProjetos({ projetos, abrirNovo = false }: { projetos: ProjetoNaLista[]; abrirNovo?: boolean }) {
  const { ativos, encerrados } = separarProjetos(projetos)
  return (
    <>
      <CabecalhoModulo rotulo="Projetos" modulo="projetos" acoes={ACOES_LISTA_PROJETOS} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <NovoProjeto key={String(abrirNovo)} inicialAberto={projetos.length === 0 || abrirNovo} />

        {ativos.length === 0 ? (
          <section aria-label="Seus projetos" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Seus projetos</h2>
            <p className="mt-2 text-base text-zinc-600">
              {projetos.length === 0 ? 'Você ainda não tem projetos. Crie o primeiro acima, por exemplo uma reforma ou uma viagem.' : 'Nenhum projeto em andamento. Os encerrados estão logo abaixo.'}
            </p>
          </section>
        ) : (
          <ListaDeCards secoes={[{ titulo: 'Seus projetos', itens: ativos.map((p) => itemDeProjeto(p.projeto, p.previsto, p.itens)) }]} />
        )}

        {encerrados.length > 0 && (
          <SecaoRecolhivel titulo={`Concluídos e cancelados (${encerrados.length})`} rotulo="Concluídos e cancelados" inicialAberta={false}>
            <ListaDeCards variante="folha" secoes={[{ titulo: null, itens: encerrados.map((p) => itemDeProjeto(p.projeto, p.previsto, p.itens)) }]} />
          </SecaoRecolhivel>
        )}
      </main>
    </>
  )
}
