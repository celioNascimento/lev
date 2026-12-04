import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CartaoCnh } from '@/components/CartaoCnh'
import { ListaDeCards } from '@/components/ListaDeCards'
import { NovoVeiculo } from '@/components/NovoVeiculo'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { ACOES_LISTA_VEICULOS } from '@/lib/menu-lev'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { itemDeVeiculo } from '@/lib/veiculos/lista'
import { separarVeiculos, type Veiculo } from '@/lib/veiculos/tipos'

export type VeiculoNaLista = { veiculo: Veiculo; atencao?: number }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// Lista de veículos da casa (os arquivados ficam recolhidos) e o botão para cadastrar um novo. Só desenha; os dados vêm prontos.
export function PainelVeiculos({ veiculos, abrirNovo = false, cnh = null, mostrarCnh = false }: { veiculos: VeiculoNaLista[]; abrirNovo?: boolean; cnh?: VencimentoVisto | null; mostrarCnh?: boolean }) {
  const { ativos, arquivados } = separarVeiculos(veiculos)
  return (
    <>
      <CabecalhoModulo rotulo="Veículos" modulo="veiculos" acoes={ACOES_LISTA_VEICULOS} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <NovoVeiculo key={String(abrirNovo)} inicialAberto={veiculos.length === 0 || abrirNovo} />

        {ativos.length === 0 ? (
          <section aria-label="Seus veículos" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Seus veículos</h2>
            <p className="mt-2 text-base text-zinc-600">
              {veiculos.length === 0 ? 'Você ainda não tem veículos. Cadastre o primeiro acima, por exemplo o carro da família.' : 'Nenhum veículo ativo. Os arquivados estão logo abaixo.'}
            </p>
          </section>
        ) : (
          <ListaDeCards secoes={[{ titulo: 'Seus veículos', itens: ativos.map((v) => itemDeVeiculo(v.veiculo, v.atencao)) }]} />
        )}

        {mostrarCnh && <CartaoCnh cnh={cnh} />}

        {arquivados.length > 0 && (
          <SecaoRecolhivel titulo={`Arquivados (${arquivados.length})`} rotulo="Arquivados" inicialAberta={false}>
            <ListaDeCards variante="folha" secoes={[{ titulo: null, itens: arquivados.map((v) => itemDeVeiculo(v.veiculo, v.atencao)) }]} />
          </SecaoRecolhivel>
        )}
      </main>
    </>
  )
}
