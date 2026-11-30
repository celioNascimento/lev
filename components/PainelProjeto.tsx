import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { FormEditarProjeto } from '@/components/FormEditarProjeto'
import { FormNovoItem } from '@/components/FormNovoItem'
import { ItemOrcamento } from '@/components/ItemOrcamento'
import { ZonaPerigosaProjeto } from '@/components/ZonaPerigosaProjeto'
import { formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { Orcamento } from '@/lib/projetos/orcamento'
import { ROTULO_STATUS, ROTULO_TIPO, type Projeto } from '@/lib/projetos/tipos'

const cartao = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200'

// Tela de um projeto: orçamento previsto (itens e meses) e os dados do projeto. Só desenha.
export function PainelProjeto({ projeto, orcamento, mesAtual }: { projeto: Projeto; orcamento: Orcamento; mesAtual: string }) {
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

        {orcamento.porMes.length > 0 && (
          <section aria-label="Previsto por mês" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Previsto por mês</h2>
            <ul className="mt-2 divide-y divide-zinc-100">
              {orcamento.porMes.map((m) => (
                <li key={m.mes} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-base text-zinc-800">{primeiraMaiuscula(rotuloMes(m.mes))}</span>
                  <span className="whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(m.valor)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Dados do projeto" className={cartao}>
          <h2 className="mb-3 text-xl font-medium text-zinc-900">Dados do projeto</h2>
          <FormEditarProjeto projeto={projeto} />
        </section>

        <ZonaPerigosaProjeto projeto={{ id: projeto.id, nome: projeto.nome }} />
      </main>
    </>
  )
}
