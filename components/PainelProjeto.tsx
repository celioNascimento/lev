import { AdicionarItem } from '@/components/AdicionarItem'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConfiguracaoProjeto, type EspacoDoProjeto } from '@/components/ConfiguracaoProjeto'
import { GastosDoProjeto } from '@/components/GastosDoProjeto'
import { ItemOrcamento } from '@/components/ItemOrcamento'
import { ACOES_TELA_PROJETO } from '@/lib/menu-lev'
import { PlanoMensal } from '@/components/PlanoMensal'
import { formatarReais } from '@/lib/financas/formatar'
import type { CompraAvulsa, GastosDoProjeto as Gastos, PrevistoXGasto } from '@/lib/projetos/gastos'
import type { Orcamento } from '@/lib/projetos/orcamento'
import { montarPlano } from '@/lib/projetos/plano'
import type { OpcaoProjeto } from '@/services/projetos-repo'
import { ROTULO_STATUS, ROTULO_TIPO, type NotaMes, type Projeto } from '@/lib/projetos/tipos'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// Tela de um projeto: orçamento previsto (um cartão por item, com os meses) e, no fim, as configurações. Só desenha.
export type GastosDaTela = { opcao: OpcaoProjeto; dados: Gastos; comparativo: PrevistoXGasto; avulsas: CompraAvulsa[] }

export function PainelProjeto({ projeto, orcamento, notas = [], mesAtual, gastos, espaco }: { projeto: Projeto; orcamento: Orcamento; notas?: NotaMes[]; mesAtual: string; gastos?: GastosDaTela; espaco?: Omit<EspacoDoProjeto, 'gastoTotal'> }) {
  return (
    <>
      <CabecalhoModulo
        modulo="projetos"
        rotulo="Previsto"
        titulo={projeto.nome}
        acoes={ACOES_TELA_PROJETO}
        painel={{ rotulo: 'Configurações do projeto', titulo: 'Configurações', conteudo: <ConfiguracaoProjeto projeto={projeto} espaco={espaco && { ...espaco, gastoTotal: gastos?.dados.total }} /> }}
        valor={formatarReais(orcamento.total)}
        detalhes={[
          ...(gastos ? [{ rotulo: 'Gasto', valor: formatarReais(gastos.dados.total) }] : []),
          { rotulo: 'Tipo', valor: ROTULO_TIPO[projeto.tipo] },
          { rotulo: 'Situação', valor: ROTULO_STATUS[projeto.status] },
          // Soma das opções (links com preço) que a pessoa marcou; à parte do previsto.
          ...(orcamento.opcoesEscolhidas > 0 ? [{ rotulo: 'Opções escolhidas', valor: formatarReais(orcamento.totalEscolhido) }] : []),
        ]}
        voltar={{ href: '/projetos', rotulo: 'Projetos' }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-28">
        <section id="orcamento" aria-label="Orçamento previsto" className={cartao}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-medium text-zinc-900">Orçamento previsto</h2>
            <AdicionarItem projetoId={projeto.id} />
          </div>
          <p className="mt-1 text-base text-zinc-600">Liste os itens e diga quanto pretende gastar em cada mês. Toque num item para abrir ou recolher.</p>
          {orcamento.itens.length === 0 && <p className="mt-3 text-base text-zinc-600">Nenhum item ainda. Toque em &quot;+ Adicionar item&quot; para começar.</p>}
        </section>

        {orcamento.itens.length > 0 && (
          <ul aria-label="Itens do orçamento" className="flex flex-col gap-4">
            {orcamento.itens.map((item) => <ItemOrcamento key={item.id} item={item} mesAtual={mesAtual} />)}
          </ul>
        )}

        {gastos && <GastosDoProjeto projeto={gastos.opcao} gastos={gastos.dados} comparativo={gastos.comparativo} avulsas={gastos.avulsas} />}

        <PlanoMensal projetoId={projeto.id} plano={montarPlano(orcamento, notas)} mesAtual={mesAtual} />
      </main>
    </>
  )
}
