import { AbasVeiculo } from '@/components/AbasVeiculo'
import type { ReactNode } from 'react'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CartaoAbastecimentos } from '@/components/CartaoAbastecimentos'
import { CartaoCustos, type CompraDoCartao, type ResumoCustos } from '@/components/CartaoCustos'
import { CartaoKm } from '@/components/CartaoKm'
import { CartaoManutencao } from '@/components/CartaoManutencao'
import { CartaoVencimentos } from '@/components/CartaoVencimentos'
import { CartaoParaCompletar, type CompraParaCompletar } from '@/components/CartaoParaCompletar'
import type { OpcaoVeiculo } from '@/components/MarcarVeiculo'
import { ConfiguracaoVeiculo } from '@/components/ConfiguracaoVeiculo'
import { ResumoAtencao } from '@/components/ResumoAtencao'
import { formatarReais } from '@/lib/financas/formatar'
import { calcularConsumo } from '@/lib/veiculos/consumo'
import { abaInicial, type Abrir, type AbaVeiculo } from '@/lib/veiculos/abas'
import { dataBR, formatarConsumo, formatarKm, formatarQuantidade } from '@/lib/veiculos/formatar'
import type { CompraLivre } from '@/lib/veiculos/gastos'
import { kmAtual, registrosDeKm, type Abastecimento, type KmDeServico, type Leitura } from '@/lib/veiculos/km'
import type { ManutencaoDaTela } from '@/lib/veiculos/manutencao-tela'
import type { VencimentosDaTela } from '@/lib/veiculos/vencimentos-tela'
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

export type { Abrir }

// Tudo o que vem do dinheiro (Contas) já calculado no servidor. Sem isto a tela mostra só km e consumo.
export type DadosDinheiro = { resumo: ResumoCustos; compras: CompraDoCartao[]; paraCompletar: CompraParaCompletar[]; comprasLivres: CompraLivre[]; opcoes: OpcaoVeiculo[] }

// A tela de um veículo: no topo gasto no mês, custo por km (no centro) e consumo médio; depois para completar, manutenção, custos, quilometragem, abastecimentos e os dados cadastrados.
// Editar, arquivar e apagar ficam na folha "Configurações do veículo" (⋮). Vencimentos, manutenção, custos, km e abastecimentos ficam em cartões aqui.
// `abrir` (vem do ⋮) abre já o formulário de abastecimento ou o de km.
export function PainelVeiculo({ veiculo, leituras, abastecimentos, hoje, abrir, aba, dinheiro, manutencao, vencimentos, servicosKm = [] }: { veiculo: Veiculo; leituras: Leitura[]; abastecimentos: Abastecimento[]; hoje: string; abrir?: Abrir; aba?: string; dinheiro?: DadosDinheiro; manutencao?: ManutencaoDaTela; vencimentos?: VencimentosDaTela; servicosKm?: KmDeServico[] }) {
  const eletrico = veiculo.combustivel === 'eletrico'
  const atual = kmAtual(registrosDeKm(leituras, abastecimentos, servicosKm))
  const consumo = calcularConsumo(abastecimentos)
  const descricao = descricaoDoVeiculo(veiculo)
  const linhas = [
    veiculo.placa && { rotulo: 'Placa', valor: formatarPlaca(veiculo.placa) },
    veiculo.combustivel && { rotulo: 'Combustível', valor: ROTULO_COMBUSTIVEL[veiculo.combustivel] },
    veiculo.valorCompra !== null && { rotulo: 'Valor da compra', valor: formatarReais(veiculo.valorCompra) },
    veiculo.dataCompra && { rotulo: 'Data da compra', valor: dataBR(veiculo.dataCompra) },
  ].filter((l): l is { rotulo: string; valor: string } => Boolean(l))
  const ultimoAbastecimento = [...abastecimentos].sort((a, b) => b.data.localeCompare(a.data))[0]
  const marcas: AbaVeiculo[] = [
    ...((vencimentos?.atencao ?? 0) > 0 ? (['resumo'] as const) : []),
    ...((manutencao?.atencao ?? 0) > 0 ? (['manutencao'] as const) : []),
  ]
  const paineis: Record<AbaVeiculo, ReactNode> = {
    resumo: (
      <>
        <ResumoAtencao veiculoId={veiculo.id} vencimentos={vencimentos} manutencao={manutencao} />
        <section aria-label="Situação" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Situação</h2>
          <dl className="mt-1 divide-y divide-zinc-100">
            <Linha rotulo="Km atual" valor={atual ? `${formatarKm(atual.km)} · ${dataBR(atual.data)}` : 'Sem registro'} />
            <Linha rotulo="Último abastecimento" valor={ultimoAbastecimento ? `${dataBR(ultimoAbastecimento.data)} · ${formatarQuantidade(ultimoAbastecimento.quantidade, eletrico)}` : 'Sem registro'} />
          </dl>
        </section>
        {vencimentos && <CartaoVencimentos veiculoId={veiculo.id} vencimentos={vencimentos} />}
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
      </>
    ),
    manutencao: <>{manutencao && <CartaoManutencao key={`serv-${abrir === 'servico'}`} veiculoId={veiculo.id} hoje={hoje} manutencao={manutencao} compras={dinheiro?.comprasLivres} inicialAberto={abrir === 'servico'} />}</>,
    custos: (
      <>
        {dinheiro && <CartaoParaCompletar veiculoId={veiculo.id} compras={dinheiro.paraCompletar} eletrico={eletrico} hoje={hoje} />}
        {dinheiro && <CartaoCustos key={`gasto-${abrir === 'gasto'}`} veiculoId={veiculo.id} hoje={hoje} resumo={dinheiro.resumo} compras={dinheiro.compras} opcoes={dinheiro.opcoes} inicialAberto={abrir === 'gasto'} />}
      </>
    ),
    uso: (
      <>
        <CartaoKm key={`km-${abrir === 'km'}`} veiculoId={veiculo.id} atual={atual} leituras={leituras} hoje={hoje} inicialAberto={abrir === 'km'} />
        <CartaoAbastecimentos key={`ab-${abrir === 'abastecer'}`} veiculoId={veiculo.id} abastecimentos={abastecimentos} eletrico={eletrico} hoje={hoje} compras={dinheiro?.comprasLivres} inicialAberto={abrir === 'abastecer'} />
      </>
    ),
  }
  return (
    <>
      <CabecalhoModulo
        modulo="veiculos"
        rotulo="Veículo"
        titulo={veiculo.apelido}
        voltar={{ href: '/veiculos', rotulo: 'Veículos' }}
        colunas={[
          { rotulo: 'Gasto no mês', valor: dinheiro ? formatarReais(dinheiro.resumo.mes) : 'Sem dados' },
          { rotulo: 'Custo por km', valor: dinheiro && dinheiro.resumo.porKmMes !== null ? formatarReais(dinheiro.resumo.porKmMes) : 'Sem dados', tom: 'destaque' },
          { rotulo: 'Consumo médio', valor: consumo.medio !== null ? formatarConsumo(consumo.medio, eletrico) : 'Sem dados' },
        ]}
        acoes={acoesTelaVeiculo(veiculo.id)}
        painel={{ rotulo: 'Configurações do veículo', titulo: 'Configurações', conteudo: <ConfiguracaoVeiculo veiculo={veiculo} contasAbertas={vencimentos?.itens.filter((i) => i.contaId !== null && i.estado !== 'pago').length ?? 0} /> }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-32">
        <AbasVeiculo key={`${abaInicial(aba, abrir)}-${abrir ?? ''}`} veiculoId={veiculo.id} eletrico={eletrico} inicial={abaInicial(aba, abrir)} marcas={marcas} paineis={paineis} />
      </main>
    </>
  )
}
