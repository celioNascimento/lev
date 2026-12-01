import { Logo } from '@/components/Logo'
import { MenuTopo } from '@/components/MenuTopo'
import { SetaDesligada, SetaDoMes } from '@/components/SetaDoMes'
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
  // Entre o seletor do mês e os números: o gráfico do saldo.
  grafico?: ReactNode
  // Link de volta no canto esquerdo. Sem ele, o canto esquerdo é o logo (que leva ao Início) e o Lev passa para perto do menu nas telas com volta.
  voltar?: { href: string; rotulo: string }
  // Sem o título grande (fica só para leitor de tela) e com menos espaço embaixo: o conteúdo sobe. Vale para telas sem `valor` e sem `colunas`.
  compacto?: boolean
  children?: ReactNode
}

// O logo leva ao Início.
function LogoDoLev({ className = '', compacto = false }: { className?: string; compacto?: boolean }) {
  return (
    <Link href="/" aria-label="Lev, início" className={`flex ${compacto ? 'min-h-10' : 'min-h-11'} items-center rounded-full px-2 ${className}`}>
      <Logo variante="nome-branco" largura={56} />
    </Link>
  )
}

const tons = { bom: 'text-emerald-300', ruim: 'text-red-300' } as const

// Topo azul das telas de Contas: o número principal em destaque, com a mesma fonte das demais telas.
export function CabecalhoAzul({ rotulo, valor, detalhes = [], colunas, mes, grafico, voltar, compacto = false, children }: Props) {
  const link = (m: string) => `${mes?.rota}?mes=${m}${mes?.consulta ? `&${mes.consulta}` : ''}`
  return (
    <header className={`bg-linear-to-b from-lev-azul-escuro via-lev-azul via-55% to-lev-azul-claro px-5 text-white ${compacto ? 'pb-8 pt-2' : 'pb-14 pt-5'}`}>
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between">
          {voltar ? (
            <Link href={voltar.href} className="-ml-2 flex min-h-11 items-center rounded-full px-2 text-base text-white/80 hover:text-white">
              ‹ {voltar.rotulo}
            </Link>
          ) : (
            <LogoDoLev className="-ml-2" compacto={compacto} />
          )}
          <div className="flex items-center gap-1">
            {voltar && <LogoDoLev compacto={compacto} />}
            <MenuTopo />
          </div>
        </div>

        {mes && (
          <nav aria-label="Escolher o mês" className={`${compacto ? 'mt-0' : 'mt-4'} grid grid-cols-[1fr_auto_1fr] items-center border-b border-lev-ouro/50 pb-1`}>
            <div className="flex justify-start">
              <SetaDoMes href={link(deslocarMes(mes.atual, -1))} rotulo="Mês anterior" sentido="anterior" />
            </div>
            <span className="text-xl font-medium">
              {primeiraMaiuscula(rotuloMes(mes.atual).split(' de ')[0])} <span className="font-normal text-white/60">{mes.atual.slice(0, 4)}</span>
            </span>
            <div className="flex items-center justify-end gap-1">
              {mes.atual !== mes.hoje && (
                <Link href={link(mes.hoje)} className="flex min-h-9 items-center rounded-full bg-white/15 px-3 text-sm font-medium text-white hover:bg-white/25">
                  Hoje
                </Link>
              )}
              {mes.atual < (mes.limite ?? mes.hoje) ? <SetaDoMes href={link(deslocarMes(mes.atual, 1))} rotulo="Próximo mês" sentido="proximo" /> : <SetaDesligada sentido="proximo" />}
            </div>
          </nav>
        )}

        {grafico && <div className={compacto ? 'mt-3' : 'mt-4'}>{grafico}</div>}

        {colunas ? (
          <>
            <h1 className="sr-only">{rotulo}</h1>
            <dl aria-label={rotulo} className={`${compacto ? 'mt-3 pt-3' : 'mt-6 pt-4'} grid gap-2 border-t border-lev-ouro/40 ${colunas.length > 2 ? 'grid-cols-[1fr_1.2fr_1fr]' : 'grid-cols-2'}`}>
              {colunas.map((c, i) => (
                <div key={c.rotulo} className={i === 0 ? 'text-left' : i === colunas.length - 1 ? 'text-right' : 'text-center'}>
                  <dt className="text-sm text-white/70">{c.rotulo}</dt>
                  <dd className={`whitespace-nowrap font-semibold tabular-nums ${i === 1 ? 'text-xl' : 'text-base'} ${c.tom ? tons[c.tom] : ''}`}>{c.valor}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : valor === undefined ? (
          <h1 className={compacto ? 'sr-only' : 'mt-6 text-3xl font-semibold leading-tight'}>{rotulo}</h1>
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
