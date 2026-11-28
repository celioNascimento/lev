import Link from 'next/link'
import type { ReactNode } from 'react'
import { primeiraMaiuscula } from '@/lib/financas/formatar'
import { deslocarMes, rotuloMes } from '@/lib/financas/periodo'

type Detalhe = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' }

type Props = {
  rotulo: string
  valor: string
  detalhes: Detalhe[]
  // Quando informado, mostra a troca de mês e mantém o resto da URL em `consulta`.
  // `limite` é o último mês que se pode abrir (padrão: o mês de hoje). A previsão vai até 12 meses à frente.
  mes?: { atual: string; hoje: string; rota: string; consulta?: string; limite?: string }
  children?: ReactNode
}

const tons = { bom: 'text-emerald-300', ruim: 'text-red-300' } as const

// Topo azul das telas de Contas: o número principal em destaque, serifado como o "Lev" do logo.
export function CabecalhoAzul({ rotulo, valor, detalhes, mes, children }: Props) {
  const link = (m: string) => `${mes?.rota}?mes=${m}${mes?.consulta ? `&${mes.consulta}` : ''}`
  return (
    <header className="bg-linear-to-b from-lev-azul-escuro via-lev-azul via-55% to-lev-azul-claro px-5 pb-14 pt-5 text-white">
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between">
          <Link href="/" className="-ml-2 rounded-full px-2 py-1.5 text-base text-white/80 hover:text-white">
            ‹ Início
          </Link>
          <span className="text-2xl font-medium text-lev-ouro" aria-hidden>
            Lev
          </span>
        </div>

        {mes && (
          <nav aria-label="Escolher o mês" className="mt-4 flex items-center justify-between rounded-full bg-white/10 p-1">
            <Link href={link(deslocarMes(mes.atual, -1))} aria-label="Mês anterior" className="rounded-full px-4 py-1.5 text-lg hover:bg-white/10">
              ‹
            </Link>
            <span className="text-base">{primeiraMaiuscula(rotuloMes(mes.atual))}</span>
            {mes.atual < (mes.limite ?? mes.hoje) ? (
              <Link href={link(deslocarMes(mes.atual, 1))} aria-label="Próximo mês" className="rounded-full px-4 py-1.5 text-lg hover:bg-white/10">
                ›
              </Link>
            ) : (
              <span aria-hidden className="px-4 py-1.5 text-lg text-white/25">
                ›
              </span>
            )}
          </nav>
        )}

        <p className="mt-6 text-base text-white/75">{rotulo}</p>
        <p className="text-5xl font-semibold leading-tight tracking-tight tabular-nums">{valor}</p>

        <dl className="mt-5 flex gap-8 border-t border-lev-ouro/40 pt-4 text-base">
          {detalhes.map((d) => (
            <div key={d.rotulo}>
              <dt className="text-white/70">{d.rotulo}</dt>
              <dd className={`text-xl font-medium tabular-nums ${d.tom ? tons[d.tom] : ''}`}>{d.valor}</dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </header>
  )
}
