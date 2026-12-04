'use client'

import { useAlternar } from '@/hooks/useAlternar'
import { useTema } from '@/hooks/useTema'
import { LinhaBotao } from '@/components/ListaDeCards'
import { SeletorTema } from '@/components/SeletorTema'
import { TEMAS } from '@/lib/tema'

// A linha "Tema" do menu ☰: mostra o tema de agora à direita e, ao tocar, abre as três escolhas logo abaixo.
// Vive dentro de um card da lista (`CartaoDaLista`).
export function LinhaTema() {
  const { tema } = useTema()
  const { aberto, abrir, fechar } = useAlternar()
  const atual = TEMAS.find((t) => t.valor === tema)?.rotulo ?? 'Automático'
  return (
    <>
      <LinhaBotao item={{ rotulo: 'Tema', icone: 'tema', href: null, valor: atual }} aoTocar={aberto ? fechar : abrir} expandido={aberto} />
      {aberto && (
        <li className="px-3 pb-3">
          <SeletorTema />
        </li>
      )}
    </>
  )
}
