import { AtencaoDoMesDaHome } from '@/components/AtencaoDoMesDaHome'
import { ProximosDiasDaHome } from '@/components/AtencaoDaHome'
import { CofreDaHome, ComprasDaHome, ProximoCompromissoDaHome, VeiculosDaHome } from '@/components/ModulosDaHome'
import { ComoEstaOMesDaHome, ProjetosAtivosDaHome } from '@/components/ResumoDaHome'
import type { BlocoId } from '@/lib/home/blocos'

// Os blocos de largura inteira, cada um lendo o que precisa. Usado pela tela inicial e pela prévia da tela Personalizar.
export function BlocoDeCartao({ id }: { id: BlocoId }) {
  switch (id) {
    case 'proximos-dias':
      return <ProximosDiasDaHome />
    case 'como-esta-o-mes':
      return <ComoEstaOMesDaHome />
    case 'projetos-ativos':
      return <ProjetosAtivosDaHome />
    case 'lista-de-compras':
      return <ComprasDaHome />
    case 'veiculos':
      return <VeiculosDaHome />
    case 'cofre':
      return <CofreDaHome />
    case 'proximo-compromisso':
      return <ProximoCompromissoDaHome />
    case 'atencao-do-mes':
      return <AtencaoDoMesDaHome />
    default:
      return null
  }
}
