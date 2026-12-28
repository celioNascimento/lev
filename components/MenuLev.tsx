'use client'

import { Menu } from 'lucide-react'
import { FolhaMenu } from '@/components/FolhaMenu'
import { CartaoDaLista, LinhaBotao } from '@/components/ListaDeCards'
import { LinhaTema } from '@/components/LinhaTema'
import { useAlternar } from '@/hooks/useAlternar'
import { useGerirFamiliaNoMenu } from '@/hooks/useGerirFamiliaNoMenu'
import { useFaltaSegundoAparelho } from '@/hooks/useFaltaSegundoAparelho'
import { usePedidosNoMenu } from '@/hooks/usePedidosNoMenu'
import { MENU_LEV, ROTA_GERIR_FAMILIA, ROTA_OUTRO_APARELHO, type SecaoMenu } from '@/lib/menu-lev'
import { ROTA_PEDIDOS_DO_MUSE } from '@/lib/muse/rotas'
import { sair } from '@/services/autenticacao'

// O ☰ do canto esquerdo: o menu do Levia no modelo de lista (ferramentas, ajustes), o tema (linha com o valor à direita) e o Sair (card à parte, em vermelho).
// Quando só há um aparelho cadastrado, o aviso para cadastrar o segundo aparece na própria linha "Cadastrar outro aparelho" (com o ponto de atenção), sem repetir o link.
export function MenuLev({ contarAparelhos, contarPedidos, conferirGestao }: { contarAparelhos?: () => Promise<number | null>; contarPedidos?: () => Promise<number | null>; conferirGestao?: () => Promise<boolean | null> } = {}) {
  const { aberto, abrir, fechar } = useAlternar()
  const faltaSegundoAparelho = useFaltaSegundoAparelho(aberto, contarAparelhos)
  const pedidosDoMuse = usePedidosNoMenu(aberto, contarPedidos)
  const podeGerirFamilia = useGerirFamiliaNoMenu(aberto, conferirGestao)

  // A linha "Cadastrar outro aparelho" ganha o aviso e o ponto enquanto falta o segundo aparelho.
  const comAviso: SecaoMenu[] = faltaSegundoAparelho
    ? MENU_LEV.map((s) => ({
        ...s,
        itens: s.itens.map((i) =>
          i.href === ROTA_OUTRO_APARELHO ? { ...i, descricao: 'Cadastre um segundo aparelho para não ficar sem acesso se perder o celular.', ponto: true } : i,
        ),
      }))
    : MENU_LEV
  // "Pedidos do Muse" só aparece enquanto há pedido esperando (com o número e o ponto de atenção), no fim da primeira lista.
  const comPedidos: SecaoMenu[] =
    pedidosDoMuse > 0
      ? comAviso.map((s, i) => (i === 0 ? { ...s, itens: [...s.itens, { rotulo: 'Pedidos para confirmar', href: ROTA_PEDIDOS_DO_MUSE, icone: 'avisos', valor: String(pedidosDoMuse), tom: 'atencao', ponto: true }] } : s))
      : comAviso
  // "Gerir a família" entra logo depois do Quadro, só para quem pode gerir (adulto autorizado, com a chave ligada).
  const secoes: SecaoMenu[] = podeGerirFamilia
    ? comPedidos.map((s) => {
        const i = s.itens.findIndex((x) => x.rotulo === 'Quadro da família')
        return i < 0 ? s : { ...s, itens: [...s.itens.slice(0, i + 1), { rotulo: 'Gerir a família', href: ROTA_GERIR_FAMILIA, icone: 'quadro' as const }, ...s.itens.slice(i + 1)] }
      })
    : comPedidos

  async function aoSair() {
    await sair()
    // Recarrega inteira: limpa o que estava na tela e deixa o login decidir para onde ir.
    window.location.replace('/entrar')
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        className="-ml-2 flex min-h-11 min-w-11 items-center justify-center rounded-full text-lev-destaque hover:bg-zinc-100"
      >
        <Menu aria-hidden size={24} />
      </button>
      {aberto && (
        <FolhaMenu
          titulo="Menu"
          secoes={secoes}
          fechar={fechar}
          rodape={
            <>
              <CartaoDaLista titulo="Aparência" variante="folha">
                <LinhaTema />
              </CartaoDaLista>
              <CartaoDaLista titulo={null} variante="folha">
                <LinhaBotao item={{ rotulo: 'Sair', icone: 'sair', href: null }} aoTocar={aoSair} perigo />
              </CartaoDaLista>
            </>
          }
        />
      )}
    </>
  )
}
