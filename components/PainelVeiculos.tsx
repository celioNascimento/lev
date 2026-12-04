import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CartaoCnh } from '@/components/CartaoCnh'
import { NovoVeiculo } from '@/components/NovoVeiculo'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { ACOES_LISTA_VEICULOS } from '@/lib/menu-lev'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { descricaoDoVeiculo, formatarPlaca, ROTULO_TIPO_VEICULO, separarVeiculos, type Veiculo } from '@/lib/veiculos/tipos'

export type VeiculoNaLista = { veiculo: Veiculo; atencao?: number }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

function LinhaVeiculo({ veiculo, atencao = 0 }: VeiculoNaLista) {
  const detalhe = descricaoDoVeiculo(veiculo)
  return (
    <li className="relative py-3">
      <Link href={`/veiculos/${veiculo.id}`} className="block after:absolute after:inset-0">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 text-base text-zinc-900">
            {veiculo.apelido}
            <span className="block text-sm text-zinc-600">{[ROTULO_TIPO_VEICULO[veiculo.tipo], detalhe].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            {veiculo.placa && <span className="whitespace-nowrap text-sm tabular-nums text-zinc-700">{formatarPlaca(veiculo.placa)}</span>}
            {atencao > 0 && <span className="rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-900">{atencao} {atencao === 1 ? 'pede atenção' : 'pedem atenção'}</span>}
          </span>
        </span>
      </Link>
    </li>
  )
}

// Lista de veículos da casa (os arquivados ficam recolhidos) e o botão para cadastrar um novo. Só desenha; os dados vêm prontos.
export function PainelVeiculos({ veiculos, abrirNovo = false, cnh = null, mostrarCnh = false }: { veiculos: VeiculoNaLista[]; abrirNovo?: boolean; cnh?: VencimentoVisto | null; mostrarCnh?: boolean }) {
  const { ativos, arquivados } = separarVeiculos(veiculos)
  return (
    <>
      <CabecalhoModulo rotulo="Veículos" modulo="veiculos" acoes={ACOES_LISTA_VEICULOS} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <NovoVeiculo key={String(abrirNovo)} inicialAberto={veiculos.length === 0 || abrirNovo} />

        <section aria-label="Seus veículos" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Seus veículos</h2>
          {veiculos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Você ainda não tem veículos. Cadastre o primeiro acima, por exemplo o carro da família.</p>
          ) : ativos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhum veículo ativo. Os arquivados estão logo abaixo.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">{ativos.map((v) => <LinhaVeiculo key={v.veiculo.id} {...v} />)}</ul>
          )}
        </section>

        {mostrarCnh && <CartaoCnh cnh={cnh} />}

        {arquivados.length > 0 && (
          <SecaoRecolhivel titulo={`Arquivados (${arquivados.length})`} rotulo="Arquivados" inicialAberta={false}>
            <ul className="mt-2 divide-y divide-zinc-100">{arquivados.map((v) => <LinhaVeiculo key={v.veiculo.id} {...v} />)}</ul>
          </SecaoRecolhivel>
        )}
      </main>
    </>
  )
}
