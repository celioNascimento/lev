import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { ConfiguracaoProjeto } from '@/components/ConfiguracaoProjeto'
import { FormNovoItem } from '@/components/FormNovoItem'
import { ItemOrcamento } from '@/components/ItemOrcamento'
import { PlanoMensal } from '@/components/PlanoMensal'
import { formatarReais } from '@/lib/financas/formatar'
import type { Orcamento } from '@/lib/projetos/orcamento'
import { montarPlano } from '@/lib/projetos/plano'
import { ROTULO_STATUS, ROTULO_TIPO, type NotaMes, type Projeto } from '@/lib/projetos/tipos'

const cartao = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200'

// Tela de um projeto: orçamento previsto (itens e meses) e, no fim, as configurações. Só desenha.
export function PainelProjeto({ projeto, orcamento, notas = [], mesAtual }: { projeto: Projeto; orcamento: Orcamento; notas?: NotaMes[]; mesAtual: string }) {
  return (
    <>
      <CabecalhoAzul
        rotulo={`Previsto em ${projeto.nome}`}
        valor={formatarReais(orcamento.total)}
        detalhes={[{ rotulo: 'Tipo', valor: ROTULO_TIPO[projeto.tipo] }, { rotulo: 'Situação', valor: ROTULO_STATUS[projeto.status] }]}
        voltar={{ href: '/projetos', rotulo: 'Projetos' }}
      />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <section aria-label="Orçamento previsto" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Orçamento previsto</h2>
          <p className="mt-1 text-base text-zinc-600">Liste os itens e diga quanto pretende gastar em cada mês.</p>
          {orcamento.itens.length === 0 ? (
            <p className="mt-3 text-base text-zinc-600">Nenhum item ainda. Comece pelo primeiro logo abaixo.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {orcamento.itens.map((item) => <ItemOrcamento key={item.id} item={item} mesAtual={mesAtual} />)}
            </ul>
          )}
          <FormNovoItem projetoId={projeto.id} />
        </section>

        <PlanoMensal projetoId={projeto.id} plano={montarPlano(orcamento, notas)} mesAtual={mesAtual} />

        <ConfiguracaoProjeto projeto={projeto} />
      </main>
    </>
  )
}
