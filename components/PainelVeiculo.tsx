import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConfiguracaoVeiculo } from '@/components/ConfiguracaoVeiculo'
import { formatarReais } from '@/lib/financas/formatar'
import { descricaoDoVeiculo, formatarPlaca, ROTULO_COMBUSTIVEL, ROTULO_TIPO_VEICULO, type Veiculo } from '@/lib/veiculos/tipos'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// dd/mm/aaaa a partir de AAAA-MM-DD (sem passar por Date, para não mudar o dia com o fuso).
const dataBR = (iso: string) => iso.split('-').reverse().join('/')

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-base text-zinc-600">{rotulo}</dt>
      <dd className="text-right text-base text-zinc-900">{valor}</dd>
    </div>
  )
}

// A tela de um veículo: os dados cadastrados. Editar, arquivar e apagar ficam na folha "Configurações do veículo" (⋮).
// Km, abastecimentos, manutenção, vencimentos e custos chegam nas próximas entregas.
export function PainelVeiculo({ veiculo }: { veiculo: Veiculo }) {
  const descricao = descricaoDoVeiculo(veiculo)
  const linhas = [
    veiculo.placa && { rotulo: 'Placa', valor: formatarPlaca(veiculo.placa) },
    veiculo.combustivel && { rotulo: 'Combustível', valor: ROTULO_COMBUSTIVEL[veiculo.combustivel] },
    veiculo.valorCompra !== null && { rotulo: 'Valor da compra', valor: formatarReais(veiculo.valorCompra) },
    veiculo.dataCompra && { rotulo: 'Data da compra', valor: dataBR(veiculo.dataCompra) },
  ].filter((l): l is { rotulo: string; valor: string } => Boolean(l))
  return (
    <>
      <CabecalhoModulo
        modulo="veiculos"
        rotulo="Veículo"
        titulo={veiculo.apelido}
        voltar={{ href: '/veiculos', rotulo: 'Veículos' }}
        acoes={[]}
        painel={{ rotulo: 'Configurações do veículo', titulo: 'Configurações', conteudo: <ConfiguracaoVeiculo veiculo={veiculo} /> }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <section aria-label="Dados do veículo" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">
            {ROTULO_TIPO_VEICULO[veiculo.tipo]}
            {veiculo.arquivado && <span className="ml-2 rounded-full bg-zinc-100 px-3 py-1 text-sm font-normal text-zinc-700">Arquivado</span>}
          </h2>
          {descricao && <p className="mt-1 text-base text-zinc-600">{descricao}</p>}
          {linhas.length > 0 ? (
            <dl className="mt-2 divide-y divide-zinc-100">{linhas.map((l) => <Linha key={l.rotulo} {...l} />)}</dl>
          ) : (
            <p className="mt-2 text-base text-zinc-600">Complete os dados em Configurações (no ⋮): placa, combustível e a compra.</p>
          )}
        </section>
        <section aria-label="Próximas etapas" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Em breve</h2>
          <p className="mt-1 text-base text-zinc-600">Km, abastecimentos e consumo, revisões, vencimentos (IPVA, seguro) e o custo do veículo chegam nas próximas etapas.</p>
        </section>
      </main>
    </>
  )
}
