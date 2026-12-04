import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CartaoAbastecimentos } from '@/components/CartaoAbastecimentos'
import { CartaoKm } from '@/components/CartaoKm'
import { ConfiguracaoVeiculo } from '@/components/ConfiguracaoVeiculo'
import { formatarReais } from '@/lib/financas/formatar'
import { calcularConsumo } from '@/lib/veiculos/consumo'
import { dataBR, formatarConsumo, formatarKm } from '@/lib/veiculos/formatar'
import { kmAtual, registrosDeKm, type Abastecimento, type Leitura } from '@/lib/veiculos/km'
import { acoesTelaVeiculo } from '@/lib/menu-lev'
import { descricaoDoVeiculo, formatarPlaca, ROTULO_COMBUSTIVEL, ROTULO_TIPO_VEICULO, type Veiculo } from '@/lib/veiculos/tipos'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-base text-zinc-600">{rotulo}</dt>
      <dd className="text-right text-base text-zinc-900">{valor}</dd>
    </div>
  )
}

export type Abrir = 'abastecer' | 'km'

// A tela de um veículo: no topo km atual e consumo; depois quilometragem, abastecimentos e os dados cadastrados.
// Editar, arquivar e apagar ficam na folha "Configurações do veículo" (⋮). Manutenção, vencimentos e custos chegam nas próximas entregas.
// `abrir` (vem do ⋮) abre já o formulário de abastecimento ou o de km.
export function PainelVeiculo({ veiculo, leituras, abastecimentos, hoje, abrir }: { veiculo: Veiculo; leituras: Leitura[]; abastecimentos: Abastecimento[]; hoje: string; abrir?: Abrir }) {
  const eletrico = veiculo.combustivel === 'eletrico'
  const atual = kmAtual(registrosDeKm(leituras, abastecimentos))
  const consumo = calcularConsumo(abastecimentos)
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
        colunas={[
          { rotulo: 'Km atual', valor: atual ? formatarKm(atual.km) : 'Sem dados' },
          { rotulo: 'Consumo médio', valor: consumo.medio !== null ? formatarConsumo(consumo.medio, eletrico) : 'Sem dados', tom: 'destaque' },
          { rotulo: 'Último trecho', valor: consumo.ultimo !== null ? formatarConsumo(consumo.ultimo, eletrico) : 'Sem dados' },
        ]}
        acoes={acoesTelaVeiculo(veiculo.id)}
        painel={{ rotulo: 'Configurações do veículo', titulo: 'Configurações', conteudo: <ConfiguracaoVeiculo veiculo={veiculo} /> }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <CartaoKm key={`km-${abrir === 'km'}`} veiculoId={veiculo.id} atual={atual} leituras={leituras} hoje={hoje} inicialAberto={abrir === 'km'} />
        <CartaoAbastecimentos key={`ab-${abrir === 'abastecer'}`} veiculoId={veiculo.id} abastecimentos={abastecimentos} eletrico={eletrico} hoje={hoje} inicialAberto={abrir === 'abastecer'} />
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
          <p className="mt-1 text-base text-zinc-600">Revisões, vencimentos (IPVA, seguro) e o custo do veículo chegam nas próximas etapas.</p>
        </section>
      </main>
    </>
  )
}
