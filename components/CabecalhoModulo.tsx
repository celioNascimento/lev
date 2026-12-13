import { ChevronLeft } from 'lucide-react'
import { TrioDeValores } from '@/components/TrioDeValores'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { MenuAcoes, type PainelDoMenu } from '@/components/MenuAcoes'
import { MenuLev } from '@/components/MenuLev'
import { SetaDesligada, SetaDoMes } from '@/components/SetaDoMes'
import { primeiraMaiuscula } from '@/lib/financas/formatar'
import { deslocarMes, rotuloMes } from '@/lib/financas/periodo'
import type { ModuloId, SecaoMenu } from '@/lib/menu-lev'

type Detalhe = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' }

type Coluna = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' | 'destaque' }

const NOME_DO_MODULO: Record<ModuloId, string> = { contas: 'Contas', projetos: 'Projetos', cofre: 'Cofre', quadro: 'Quadro', veiculos: 'Veículos', analises: 'Análises' }

type Props = {
  // O título da tela (e o rótulo do número, quando há `valor`).
  rotulo: string
  // Título da barra, quando o `rotulo` não serve (ele é o rótulo de um número). Padrão: o `rotulo`, ou o nome do módulo se há número.
  titulo?: string
  // O mês numa linha própria, logo abaixo da barra (como no app de referência), em vez de dentro dela. A barra mostra o título.
  mesAbaixo?: boolean
  // Qual módulo é: decide o nome na barra (quando o título é o rótulo de um número) e as ações do ⋮. Padrão: Contas.
  modulo?: ModuloId
  // Número em destaque, num card logo abaixo da barra. Sem `valor` nem `colunas`, o rótulo vira o título da barra.
  valor?: string
  detalhes?: Detalhe[]
  // Em vez do número grande, até três números lado a lado (esquerda, meio, direita).
  colunas?: Coluna[]
  // Quando informado, a barra mostra a troca de mês e mantém o resto da URL em `consulta`.
  // `limite` é o último mês que se pode abrir (padrão: o mês de hoje). A previsão vai até 12 meses à frente.
  mes?: { atual: string; hoje: string; rota: string; consulta?: string; limite?: string }
  // Dentro do card, entre o seletor do mês e os números: o gráfico do saldo.
  grafico?: ReactNode
  // Telas internas sem mês: uma seta de voltar ao lado do ☰. Telas com troca de mês não têm a seta (ficaria ao lado das setas do mês); lá se volta pelo botão do celular ou pelo menu.
  voltar?: { href: string; rotulo: string }
  // Ações do ⋮ desta tela, no lugar das padrão do módulo.
  acoes?: SecaoMenu[]
  // Uma linha no fim do ⋮ que abre uma folha com este conteúdo (ex.: as configurações do projeto).
  painel?: PainelDoMenu
  // O chip do espaço (Tudo/Meu/Família), ao lado do ⋮: passe `<EspacoNaBarra />`. Só nas telas que leem os dados pelo espaço; some sozinho quando a pessoa tem uma casa só.
  // É um encaixe (e não um import aqui) porque o chip é de servidor e este cabeçalho também roda dentro de telas de cliente.
  espaco?: ReactNode
  // Uma linha no fim do ⋮ vinda do servidor: nas telas de Contas, `<AtualizarSaldosNaBarra />` (só adulto vê). É encaixe pelo mesmo motivo do `espaco`.
  atualizar?: ReactNode
  // Dentro do card, depois dos números (atalhos, avisos).
  children?: ReactNode
}

const tons = { bom: 'text-lev-verde', ruim: 'text-lev-vermelho' } as const

// Cabeçalho das telas dos módulos: uma barra limpa, sem a marca (quem está aqui já sabe que é o Levia).
// ☰ menu do Levia (+ seta de voltar nas telas internas) · título ou troca de mês · ⋮ ações da tela.
// Números e gráfico, quando há, ficam num card logo abaixo da barra.
export function CabecalhoModulo({ rotulo, titulo: tituloDado, mesAbaixo = false, modulo = 'contas', valor, detalhes = [], colunas, mes, grafico, voltar, acoes, painel, espaco, atualizar, children }: Props) {
  const link = (m: string) => `${mes?.rota}?mes=${m}${mes?.consulta ? `&${mes.consulta}` : ''}`
  const temNumero = valor !== undefined || Boolean(colunas)
  const titulo = tituloDado ?? (temNumero ? NOME_DO_MODULO[modulo] : rotulo)
  const mesNaBarra = Boolean(mes) && !mesAbaixo
  const temCard = temNumero || detalhes.length > 0 || Boolean(grafico) || Boolean(children)

  return (
    <>
      <header className="cabecalho-lev px-5 text-lev-destaque">
        <div className="mx-auto w-full max-w-2xl">
          <div className="grid min-h-14 grid-cols-[1fr_auto_1fr] items-center gap-1">
            <div className="flex items-center justify-start">
              <MenuLev />
              {voltar && !mes && (
                <Link href={voltar.href} aria-label={`Voltar para ${voltar.rotulo}`} className="flex size-11 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900">
                  <ChevronLeft aria-hidden size={24} strokeWidth={1.75} />
                </Link>
              )}
            </div>

            {mes && mesNaBarra ? (
              <nav aria-label="Escolher o mês" className="flex items-center">
                <SetaDoMes href={link(deslocarMes(mes.atual, -1))} rotulo="Mês anterior" sentido="anterior" />
                <h1 className="min-w-28 text-center text-xl font-medium">
                  {!temNumero && <span className="sr-only">{rotulo}: </span>}
                  {primeiraMaiuscula(rotuloMes(mes.atual).split(' de ')[0])} <span className="font-normal text-zinc-500">{mes.atual.slice(0, 4)}</span>
                </h1>
                {mes.atual < (mes.limite ?? mes.hoje) ? <SetaDoMes href={link(deslocarMes(mes.atual, 1))} rotulo="Próximo mês" sentido="proximo" /> : <SetaDesligada sentido="proximo" />}
              </nav>
            ) : (
              <h1 className="max-w-56 truncate text-center text-xl font-medium sm:max-w-sm">{titulo}</h1>
            )}

            <div className="flex items-center justify-end gap-1">
              {espaco}
              <MenuAcoes modulo={modulo} acoes={acoes} painel={painel} extra={atualizar} />
            </div>
          </div>

          {mes && mesAbaixo && (
            <nav aria-label="Escolher o mês" className="grid grid-cols-[1fr_auto_1fr] items-center pb-2">
              <span />
              <div className="flex items-center">
                <SetaDoMes href={link(deslocarMes(mes.atual, -1))} rotulo="Mês anterior" sentido="anterior" />
                <span className="min-w-28 text-center text-xl font-medium underline decoration-zinc-400 underline-offset-4">
                  {primeiraMaiuscula(rotuloMes(mes.atual).split(' de ')[0])} <span className="font-normal text-zinc-500">{mes.atual.slice(0, 4)}</span>
                </span>
                {mes.atual < (mes.limite ?? mes.hoje) ? <SetaDoMes href={link(deslocarMes(mes.atual, 1))} rotulo="Próximo mês" sentido="proximo" /> : <SetaDesligada sentido="proximo" />}
              </div>
              <div className="flex justify-end">
                {mes.atual !== mes.hoje && (
                  <Link href={link(mes.hoje)} className="flex min-h-9 items-center rounded-full bg-zinc-100 px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-200">
                    Hoje
                  </Link>
                )}
              </div>
            </nav>
          )}

          {mesNaBarra && mes && mes.atual !== mes.hoje && (
            <div className="flex justify-center pb-2">
              <Link href={link(mes.hoje)} className="flex min-h-9 items-center rounded-full bg-zinc-100 px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-200">
                Hoje
              </Link>
            </div>
          )}
        </div>
      </header>

      {temCard && (
        <section aria-label={colunas ? undefined : rotulo} className="mx-auto w-full max-w-2xl px-5 pt-4">
          <div className="rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200">
            {grafico && <div className="mb-3">{grafico}</div>}

            {colunas ? (
              <TrioDeValores rotulo={rotulo} valores={colunas} className={grafico ? 'border-t border-zinc-200 pt-3' : ''} />
            ) : valor !== undefined ? (
              <>
                <p className="text-base text-zinc-600">{rotulo}</p>
                <p className="text-5xl font-semibold leading-tight tabular-nums">{valor}</p>
              </>
            ) : null}

            {detalhes.length > 0 && (
              <dl className={`flex flex-wrap gap-x-8 gap-y-3 text-base ${temNumero ? 'mt-4 border-t border-zinc-200 pt-4' : ''}`}>
                {detalhes.map((d) => (
                  <div key={d.rotulo}>
                    <dt className="text-zinc-600">{d.rotulo}</dt>
                    <dd className={`text-xl font-medium tabular-nums ${d.tom ? tons[d.tom] : ''}`}>{d.valor}</dd>
                  </div>
                ))}
              </dl>
            )}
            {children}
          </div>
        </section>
      )}
    </>
  )
}
