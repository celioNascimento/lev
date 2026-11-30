import { Settings } from 'lucide-react'
import { Logo } from '@/components/Logo'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { primeiraMaiuscula } from '@/lib/financas/formatar'
import { deslocarMes, rotuloMes } from '@/lib/financas/periodo'

type Detalhe = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' }

type Coluna = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' }

type Props = {
  rotulo: string
  // Sem `valor`, o rótulo vira o título da tela (telas de configuração, sem número em destaque).
  valor?: string
  detalhes?: Detalhe[]
  // Em vez do número grande, até três números lado a lado (esquerda, meio, direita). O rótulo vira só título para leitor de tela.
  colunas?: Coluna[]
  // Quando informado, mostra a troca de mês e mantém o resto da URL em `consulta`.
  // `limite` é o último mês que se pode abrir (padrão: o mês de hoje). A previsão vai até 12 meses à frente.
  mes?: { atual: string; hoje: string; rota: string; consulta?: string; limite?: string }
  // Link de volta no canto esquerdo (padrão: Início).
  voltar?: { href: string; rotulo: string }
  children?: ReactNode
}

const tons = { bom: 'text-emerald-300', ruim: 'text-red-300' } as const

// Topo azul das telas de Contas: o número principal em destaque, com a mesma fonte das demais telas.
export function CabecalhoAzul({ rotulo, valor, detalhes = [], colunas, mes, voltar = { href: '/', rotulo: 'Início' }, children }: Props) {
  const link = (m: string) => `${mes?.rota}?mes=${m}${mes?.consulta ? `&${mes.consulta}` : ''}`
  return (
    <header className="bg-linear-to-b from-lev-azul-escuro via-lev-azul via-55% to-lev-azul-claro px-5 pb-14 pt-5 text-white">
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between">
          <Link href={voltar.href} className="-ml-2 flex min-h-11 items-center rounded-full px-2 text-base text-white/80 hover:text-white">
            ‹ {voltar.rotulo}
          </Link>
          <div className="flex items-center gap-1">
            <Link href="/contas/configuracoes" aria-label="Configurações" className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-white/80 hover:text-white">
              <Settings aria-hidden size={22} />
            </Link>
            <Link href="/" aria-label="Lev, início" className="flex min-h-11 items-center rounded-full px-2">
              <Logo variante="nome-branco" largura={56} />
            </Link>
          </div>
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

        {colunas ? (
          <>
            <h1 className="sr-only">{rotulo}</h1>
            <dl aria-label={rotulo} className={`mt-6 grid gap-2 border-t border-lev-ouro/40 pt-4 ${colunas.length > 2 ? 'grid-cols-[1fr_1.2fr_1fr]' : 'grid-cols-2'}`}>
              {colunas.map((c, i) => (
                <div key={c.rotulo} className={i === 0 ? 'text-left' : i === colunas.length - 1 ? 'text-right' : 'text-center'}>
                  <dt className="text-sm text-white/70">{c.rotulo}</dt>
                  <dd className={`whitespace-nowrap font-semibold tabular-nums ${i === 1 ? 'text-xl' : 'text-base'} ${c.tom ? tons[c.tom] : ''}`}>{c.valor}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : valor === undefined ? (
          <h1 className="mt-6 text-3xl font-semibold leading-tight">{rotulo}</h1>
        ) : (
          <>
            <p className="mt-6 text-base text-white/75">{rotulo}</p>
            <p className="text-5xl font-semibold leading-tight tracking-tight tabular-nums">{valor}</p>
          </>
        )}

        {detalhes.length > 0 && (
          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-lev-ouro/40 pt-4 text-base">
            {detalhes.map((d) => (
              <div key={d.rotulo}>
                <dt className="text-white/70">{d.rotulo}</dt>
                <dd className={`text-xl font-medium tabular-nums ${d.tom ? tons[d.tom] : ''}`}>{d.valor}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </header>
  )
}
