import { AvisoDePedidosDoMuse } from '@/components/AvisoDePedidosDoMuse'
import { ListaDeCards } from '@/components/ListaDeCards'
import { LIMITE_DE_CHAVES_ATIVAS, VALIDADE_DIAS } from '@/lib/muse/chave'
import { ROTA_CHAVES_DO_MUSE, ROTA_COMO_CONECTAR_MUSE, ROTA_NOVA_CHAVE_DO_MUSE, ROTA_O_QUE_O_MUSE_VE } from '@/lib/muse/rotas'
import { AVISO_CURTO_DO_MUSE } from '@/lib/muse/textos'

// A tela inicial de Configurações > Muse: duas linhas de aviso e um atalho por assunto (cada um abre a sua tela curta).
export function HubDoMuse({ ativas, pedidos }: { ativas: number; pedidos: number }) {
  return (
    <>
      <AvisoDePedidosDoMuse quantidade={pedidos} />
      <p className="text-base text-zinc-700">{AVISO_CURTO_DO_MUSE}</p>
      <ListaDeCards
        secoes={[
          {
            titulo: null,
            itens: [
              { rotulo: 'Minhas chaves', descricao: 'Veja o que está valendo e revogue o que não usa mais.', href: ROTA_CHAVES_DO_MUSE, icone: 'senha', valor: ativas === 1 ? '1 ativa' : `${ativas} ativas` },
              { rotulo: 'Gerar nova chave', descricao: `Vale ${VALIDADE_DIAS} dias, com até ${LIMITE_DE_CHAVES_ATIVAS} ativas ao mesmo tempo.`, href: ROTA_NOVA_CHAVE_DO_MUSE, icone: 'adicionar' },
              { rotulo: 'Como conectar', descricao: 'O passo a passo e o endereço do documento do Levia.', href: ROTA_COMO_CONECTAR_MUSE, icone: 'dados' },
              { rotulo: 'O que o Muse pode ver', descricao: 'O que sai para a Meta, o que ele pode propor e o que nunca sai.', href: ROTA_O_QUE_O_MUSE_VE, icone: 'privacidade' },
            ],
          },
        ]}
      />
    </>
  )
}
