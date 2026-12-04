'use client'

import Link from 'next/link'
import { CalendarRange, Car, KeyRound, LockKeyhole, Users, ClipboardCheck, FolderKanban, FolderPlus, Home, Landmark, List, ListChecks, PencilLine, Plus, Settings, ShieldCheck, Tag, Tags, TrendingUp, Upload, WalletCards } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Folha } from '@/components/Folha'
import type { IconeMenu, SecaoMenu } from '@/lib/menu-lev'

const ICONES: Record<IconeMenu, LucideIcon> = {
  novo: FolderPlus,
  orcamento: ListChecks,
  plano: CalendarRange,
  inicio: Home,
  contas: Landmark,
  projetos: FolderKanban,
  configuracoes: Settings,
  seguranca: ShieldCheck,
  senha: KeyRound,
  lancar: PencilLine,
  categorias: Tags,
  bancos: Landmark,
  cartao: WalletCards,
  adicionar: Plus,
  conferir: ClipboardCheck,
  importar: Upload,
  tag: Tag,
  evolucao: TrendingUp,
  lista: List,
  cofre: LockKeyhole,
  quadro: Users,
  veiculo: Car,
}

export const linhaDoMenu = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-base'

type Props = {
  titulo: string
  secoes: SecaoMenu[]
  fechar: () => void
  // Entra depois das seções (o ☰ põe aqui o tema e o Sair).
  rodape?: ReactNode
}

// A folha do menu: as seções e os itens. Toque numa linha fecha.
export function FolhaMenu({ titulo, secoes, fechar, rodape }: Props) {
  return (
    <Folha titulo={titulo} fechar={fechar}>
      <nav aria-label={titulo} className="mt-2">
        {secoes.map((secao) => (
          <div key={secao.titulo ?? 'atalhos'}>
            {secao.titulo && <h3 className="px-3 pb-1 pt-4 text-sm font-medium text-zinc-500">{secao.titulo}</h3>}
            <ul className="flex flex-col">
              {secao.itens.map((item) => {
                const Icone = ICONES[item.icone]
                return (
                  <li key={item.rotulo}>
                    {item.href ? (
                      <Link href={item.href} onClick={fechar} className={`${linhaDoMenu} text-zinc-900 hover:bg-zinc-50`}>
                        <Icone aria-hidden size={20} className="shrink-0 text-lev-destaque" />
                        {item.rotulo}
                      </Link>
                    ) : (
                      <span aria-disabled="true" className={`${linhaDoMenu} text-zinc-400`}>
                        <Icone aria-hidden size={20} className="shrink-0" />
                        <span>{item.rotulo}</span>
                        {item.nota && <span className="ml-auto text-sm">{item.nota}</span>}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      {rodape}
    </Folha>
  )
}
