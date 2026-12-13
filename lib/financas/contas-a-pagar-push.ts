import { atrasadasAntes, ocorrenciasDoMes, type ContaAPagar, type PagamentoConta } from './contas-a-pagar'
import { formatarReais } from './formatar'
import { somarDias } from './ocultar'

// Aviso no celular das contas a pagar: regras puras (sem rede, sem banco). Quem envia está em services/push.ts.
// Três momentos, todos às 8h (horário de Brasília, definido no agendador):
//  - no dia do vencimento ("hoje"),
//  - na véspera ("amanhã"),
//  - todo dia, enquanto a conta ficar atrasada e sem pagamento.
// Na tela bloqueada aparece o nome da conta e, só para adulto que mantém "Mostrar valores" ligado, o valor estimado (13/12).
// Quem decide se o valor entra é quem chama `montarAviso` (filho e tablet nunca recebem valor).

export type ContaComCasa = ContaAPagar & { casaId: string }
export type QuandoAvisar = 'hoje' | 'amanha' | 'atrasada'
export type ItemDeAviso = { contaId: string; casaId: string; nome: string; valor: number; quando: QuandoAvisar }
export type Aviso = { titulo: string; corpo: string; url: string; tag: string }

export const TITULO_DO_AVISO = 'Contas a pagar'
export const URL_DO_AVISO = '/contas/pagar'
// Mesma tag em todo aviso: um aviso novo substitui o anterior em vez de empilhar.
export const TAG_DO_AVISO = 'contas-a-pagar'
// Quantos nomes cabem em cada grupo antes de virar "e mais N".
export const NOMES_POR_GRUPO = 3

// Tudo o que merece aviso hoje, com a casa de cada conta (quem recebe depende da casa).
// Conta já paga nunca entra. Fatura do cartão fica de fora (já tem o ponto na aba Cartão).
export function itensDeAviso(contas: ContaComCasa[], pagamentos: PagamentoConta[], hoje: string): ItemDeAviso[] {
  const casaDe = new Map(contas.map((c) => [c.id, c.casaId]))
  const amanha = somarDias(hoje, 1)
  const mesDeHoje = hoje.slice(0, 7)
  const doMes = ocorrenciasDoMes(contas, pagamentos, mesDeHoje, hoje)
  const doMesDeAmanha = amanha.slice(0, 7) === mesDeHoje ? doMes : ocorrenciasDoMes(contas, pagamentos, amanha.slice(0, 7), hoje)

  const saida: ItemDeAviso[] = []
  const item = (o: { contaId: string; nome: string; valorEstimado: number }, quando: QuandoAvisar) => {
    const casaId = casaDe.get(o.contaId)
    if (casaId) saida.push({ contaId: o.contaId, casaId, nome: o.nome, valor: o.valorEstimado, quando })
  }

  for (const o of atrasadasAntes(contas, pagamentos, mesDeHoje, hoje)) item(o, 'atrasada')
  for (const o of doMes) {
    if (o.situacao === 'atrasada') item(o, 'atrasada')
    else if (o.situacao === 'hoje') item(o, 'hoje')
  }
  for (const o of doMesDeAmanha) {
    if (o.pagamento === null && o.vencimento === amanha) item(o, 'amanha')
  }
  return saida
}

const rotulos: Record<QuandoAvisar, [string, string]> = {
  hoje: ['Vence hoje', 'Vencem hoje'],
  amanha: ['Vence amanhã', 'Vencem amanhã'],
  atrasada: ['Atrasada', 'Atrasadas'],
}
const ORDEM: QuandoAvisar[] = ['atrasada', 'hoje', 'amanha']

// Junta os itens de UMA pessoa num aviso só: "Atrasada: Aluguel · Vence hoje: Luz, Água". Sem itens, não há aviso.
// `comValor` (padrão: não) põe o valor estimado ao lado de cada nome: "Vence hoje: Luz R$ 120,00, Água R$ 80,00".
export function montarAviso(itens: ItemDeAviso[], comValor = false): Aviso | null {
  const partes: string[] = []
  for (const quando of ORDEM) {
    const doGrupo = itens.filter((i) => i.quando === quando)
    const nomes = [...new Set(doGrupo.map((i) => (comValor ? `${i.nome} ${formatarReais(i.valor)}` : i.nome)))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    if (nomes.length === 0) continue
    const [singular, plural] = rotulos[quando]
    const mostrados = nomes.slice(0, NOMES_POR_GRUPO).join(', ')
    const resto = nomes.length - NOMES_POR_GRUPO
    partes.push(`${nomes.length === 1 ? singular : plural}: ${mostrados}${resto > 0 ? ` e mais ${resto}` : ''}`)
  }
  if (partes.length === 0) return null
  return { titulo: TITULO_DO_AVISO, corpo: partes.join(' · '), url: URL_DO_AVISO, tag: TAG_DO_AVISO }
}

// Quem recebe: só quem é membro da casa da conta (família avisa os dois; o espaço "Meu" avisa só o dono).
export function itensDaPessoa(itens: ItemDeAviso[], casasDela: string[]): ItemDeAviso[] {
  const minhas = new Set(casasDela)
  return itens.filter((i) => minhas.has(i.casaId))
}
