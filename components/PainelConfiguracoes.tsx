import { ArrowLeftRight, ChevronRight, ClipboardCheck, Landmark, ListChecks, Plus, Tags, Upload, UserRound, WalletCards } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { SECOES_CONFIG, type IconeConfig } from '@/lib/configuracoes'

const ICONES: Record<IconeConfig, LucideIcon> = { cartao: WalletCards, bancos: Landmark, contas: ListChecks, adicionar: Plus, conferir: ClipboardCheck, importar: Upload, categorias: Tags, espacos: ArrowLeftRight, pessoa: UserRound }

// A página inicial das Configurações: só a lista. Cada assunto tem a sua tela.
export function PainelConfiguracoes() {
  return (
    <>
      <CabecalhoModulo rotulo="Configurações" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        {SECOES_CONFIG.map((secao) => (
          <section key={secao.titulo} aria-label={secao.titulo} className="rounded-2xl bg-lev-card p-2 shadow-sm ring-1 ring-zinc-200">
            <h2 className="px-3 pb-1 pt-3 text-sm font-medium text-zinc-500">{secao.titulo}</h2>
            <ul className="divide-y divide-zinc-100">
              {secao.itens.map((item) => {
                const Icone = ICONES[item.icone]
                return (
                  <li key={item.href}>
                    <Link href={item.href} className="flex min-h-16 items-center gap-3 rounded-xl px-3 py-2 hover:bg-zinc-50">
                      <Icone aria-hidden size={22} className="shrink-0 text-lev-destaque" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-medium text-zinc-900">{item.rotulo}</span>
                        <span className="block text-sm text-zinc-600">{item.descricao}</span>
                      </span>
                      <ChevronRight aria-hidden size={20} className="shrink-0 text-zinc-400" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  )
}
