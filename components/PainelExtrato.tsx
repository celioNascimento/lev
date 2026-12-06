import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { DividirLancamento } from '@/components/DividirLancamento'
import { EditorCategoria } from '@/components/EditorCategoria'
import { MarcarInterna } from '@/components/MarcarInterna'
import { MarcarContaAPagar } from '@/components/MarcarContaAPagar'
import { MoverMesDoGasto } from '@/components/MoverMesDoGasto'
import { MarcarProjeto } from '@/components/MarcarProjeto'
import { MarcarVeiculo, type OpcaoVeiculo } from '@/components/MarcarVeiculo'
import { SeloOculta } from '@/components/SeloOculta'
import { SEM_CATEGORIA_RENDA } from '@/lib/financas/categorias'
import type { DadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import type { Extrato } from '@/lib/financas/extrato'
import { formatarDia, formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import type { ContaCorrente } from '@/services/financas-repo'
import type { OpcaoProjeto } from '@/services/projetos-repo'

// `destinos`: contas criadas à mão (como Dinheiro) que podem receber um saque.
// `gruposRenda`: as categorias de renda para escolher numa entrada.
type Props = { conta: ContaCorrente; extrato: Extrato; mes: string; mesAtual: string; grupos: string[]; gruposRenda?: string[]; destinos?: { id: string; nome: string }[]; projetos?: OpcaoProjeto[]; veiculos?: OpcaoVeiculo[]; contaDaSaida?: DadosDaSaida }

const sinal = (n: number) => (n > 0 ? `+ ${formatarReais(n)}` : formatarReais(n))

// Extrato de uma conta: o mês dia a dia, com o saldo no fim de cada dia e a categoria de cada gasto editável.
export function PainelExtrato({ conta, extrato, mes, mesAtual, grupos, gruposRenda = [], destinos = [], projetos = [], veiculos = [], contaDaSaida }: Props) {
  return (
    <>
      <CabecalhoModulo
        rotulo={`${conta.nome}${conta.finalNumero ? ` · final ${conta.finalNumero}` : ''}`}
        titulo={`${conta.nome}${conta.finalNumero ? ` · final ${conta.finalNumero}` : ''}`}
        mesAbaixo
        colunas={[
          { rotulo: 'Entrou no mês', valor: formatarReais(extrato.entrou), tom: 'bom' },
          { rotulo: 'Saldo', valor: formatarReais(conta.saldo) },
          { rotulo: 'Saiu no mês', valor: formatarReais(extrato.saiu) },
        ]}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas/extrato', consulta: `conta=${conta.id}` }}
        voltar={{ href: `/contas?mes=${mes}`, rotulo: 'Mês' }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Movimentações" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          {extrato.dias.length === 0 ? (
            <p className="text-base text-zinc-600">Nenhuma movimentação nesta conta neste mês.</p>
          ) : (
            <div className="flex flex-col gap-5">
              {extrato.dias.map((d) => (
                <div key={d.dia}>
                  <div className="flex items-baseline justify-between gap-3 border-b border-lev-ouro/50 pb-1">
                    <h3 className="whitespace-nowrap text-base font-semibold text-zinc-900">{primeiraMaiuscula(formatarDia(d.dia))}</h3>
                    {d.saldoFinal !== null && <span className="text-right text-sm tabular-nums text-zinc-600">Saldo do dia {formatarReais(d.saldoFinal)}</span>}
                  </div>
                  <ul className="divide-y divide-zinc-100">
                    {d.linhas.map((l) => l.reservada ? (
                      // Escondida de quem lê: só hora, texto neutro e valor. Sem categoria, sem aviso e sem clique.
                      <li key={l.id} className="flex items-start justify-between gap-3 py-2.5">
                        <span className="block min-w-0 truncate text-base text-zinc-900">{l.hora && <span className="mr-2 text-sm tabular-nums text-zinc-600">{l.hora}</span>}{l.descricao}</span>
                        <span className={`shrink-0 text-base font-semibold tabular-nums ${l.fluxo > 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>{l.estimada ? '≈ ' : ''}{sinal(l.fluxo)}</span>
                      </li>
                    ) : (
                      <li key={l.id} className="flex items-start justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block truncate text-base text-zinc-900">{l.hora && <span className="mr-2 text-sm tabular-nums text-zinc-600">{l.hora}</span>}{l.descricao}</span>
                          {l.nota && <span className="block text-sm text-zinc-700">{l.nota}</span>}
                          <span className="block text-sm text-zinc-600">
                            {l.estimada && <span className="mr-2">{l.estimada}, valor estimado</span>}
                            {l.divisao ? (
                              <DividirLancamento transacao={{ id: l.id, descricao: l.descricao, ocultaAte: l.ocultaAte }} grupos={grupos} gruposRenda={gruposRenda} rotulo={`Dividido em ${l.divisao.length}: ${l.divisao.map((p) => p.grupo).join(', ')}`} />
                            ) : l.editavel ? (
                              <EditorCategoria transacao={{ id: l.id, descricao: l.descricao, grupo: l.grupo, nota: l.nota, ocultaAte: l.ocultaAte }} grupos={grupos} />
                            ) : l.editavelRenda ? (
                              <>
                                {l.natureza === 'transferencia_propria' && l.aviso && <span className="mr-2">{l.aviso}</span>}
                                <EditorCategoria tipo="renda" transacao={{ id: l.id, descricao: l.descricao, grupo: l.categoriaRenda ?? SEM_CATEGORIA_RENDA, nota: l.nota, ocultaAte: l.ocultaAte }} grupos={gruposRenda} rotulo={l.categoriaRenda ?? 'Dar categoria de renda'} />
                              </>
                            ) : (
                              l.aviso
                            )}
                          </span>
                          <SeloOculta ate={l.ocultaAte} />
                          {l.marcavel && <MarcarInterna linha={{ id: l.id, descricao: l.descricao, interna: l.interna, saida: l.saida, pessoa: l.pessoa }} destinos={destinos} />}
                          {l.projetavel && !l.veiculo && (l.ocultaAte ? <span className="block text-sm text-zinc-600">Compra oculta não entra em projeto</span> : <MarcarProjeto linha={{ id: l.id, descricao: l.descricao, projeto: l.projeto, parcelada: l.parcelada }} opcoes={projetos} />)}
                          {l.veiculavel && !l.projeto && !l.ocultaAte && <MarcarVeiculo linha={{ id: l.id, descricao: l.descricao, veiculo: l.veiculo, parcelada: l.parcelada }} opcoes={veiculos} />}
                          {l.moverMes && <MoverMesDoGasto linha={{ id: l.id, descricao: l.descricao, dia: d.dia, mesGasto: l.mesGasto }} />}
                          {l.contavel && contaDaSaida && (
                            <span className="block">
                              <MarcarContaAPagar lancamento={{ id: l.id, descricao: l.descricao, valor: -l.fluxo, dia: d.dia, tipo: l.contavel, grupo: l.grupo, sub: l.sub }} dados={contaDaSaida} grupos={grupos} />
                            </span>
                          )}
                        </span>
                        <span className={`shrink-0 text-base font-semibold tabular-nums ${l.fluxo > 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>{l.estimada ? '≈ ' : ''}{sinal(l.fluxo)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-sm text-zinc-600">O saldo do fim de cada dia é calculado a partir do saldo de hoje; o banco informa só o saldo atual.</p>
        </section>
      </main>
    </>
  )
}
