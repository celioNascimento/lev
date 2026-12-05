'use client'

import { Menu } from 'lucide-react'
import { FolhaMenu } from '@/components/FolhaMenu'
import { CartaoDaLista, LinhaBotao } from '@/components/ListaDeCards'
import { LinhaTema } from '@/components/LinhaTema'
import { useAlternar } from '@/hooks/useAlternar'
import { useFaltaSegundoAparelho } from '@/hooks/useFaltaSegundoAparelho'
import { MENU_LEV, ROTA_OUTRO_APARELHO } from '@/lib/menu-lev'
import { sair } from '@/services/autenticacao'

// O ☰ do canto esquerdo: o menu do Levia no modelo de lista (ferramentas, ajustes), o tema (linha com o valor à direita) e o Sair (card à parte, em vermelho).
// Quando só há um aparelho cadastrado, o aviso para cadastrar o segundo aparece na própria linha "Cadastrar outro aparelho" (com o ponto de atenção), sem repetir o link.
export function MenuLev({ contarAparelhos }: { contarAparelhos?: () => Promise<number | null> } = {}) {
  const { aberto, abrir, fechar } = useAlternar()
  const faltaSegundoAparelho = useFaltaSegundoAparelho(aberto, contarAparelhos)

  // A linha "Cadastrar outro aparelho" ganha o aviso e o ponto enquanto falta o segundo aparelho.
  const secoes = faltaSegundoAparelho
    ? MENU_LEV.map((s) => ({
        ...s,
        itens: s.itens.map((i) =>
          i.href === ROTA_OUTRO_APARELHO ? { ...i, descricao: 'Cadastre um segundo aparelho para não ficar sem acesso se perder o celular.', ponto: true } : i,
        ),
      }))
    : MENU_LEV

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
