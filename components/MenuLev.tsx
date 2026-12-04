'use client'

import Link from 'next/link'
import { Menu } from 'lucide-react'
import { FolhaMenu } from '@/components/FolhaMenu'
import { CartaoDaLista, LinhaBotao } from '@/components/ListaDeCards'
import { LinhaTema } from '@/components/LinhaTema'
import { useAlternar } from '@/hooks/useAlternar'
import { useFaltaSegundoAparelho } from '@/hooks/useFaltaSegundoAparelho'
import { MENU_LEV } from '@/lib/menu-lev'
import { sair } from '@/services/autenticacao'

// O ☰ do canto esquerdo: o menu do Lev no modelo de lista (ferramentas, ajustes), o tema (linha com o valor à direita) e o Sair (card à parte, em vermelho).
// Por último, quando só há um aparelho cadastrado, o aviso para cadastrar o segundo.
export function MenuLev({ contarAparelhos }: { contarAparelhos?: () => Promise<number | null> } = {}) {
  const { aberto, abrir, fechar } = useAlternar()
  const faltaSegundoAparelho = useFaltaSegundoAparelho(aberto, contarAparelhos)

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
        className="-ml-2 flex min-h-11 min-w-11 items-center justify-center rounded-full text-zinc-900 hover:bg-zinc-100"
      >
        <Menu aria-hidden size={24} />
      </button>
      {aberto && (
        <FolhaMenu
          titulo="Menu"
          secoes={MENU_LEV}
          fechar={fechar}
          rodape={
            <>
              <CartaoDaLista titulo="Aparência" variante="folha">
                <LinhaTema />
              </CartaoDaLista>
              <CartaoDaLista titulo={null} variante="folha">
                <LinhaBotao item={{ rotulo: 'Sair', icone: 'sair', href: null }} aoTocar={aoSair} perigo />
              </CartaoDaLista>
              {faltaSegundoAparelho && (
                <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Cadastre um segundo aparelho para não ficar sem acesso se perder o celular.{' '}
                  <Link href="/seguranca/configurar" onClick={fechar} className="font-semibold underline">
                    Cadastrar agora
                  </Link>
                </p>
              )}
            </>
          }
        />
      )}
    </>
  )
}
