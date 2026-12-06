import { ocorrenciasDoMes, type ContaAPagar, type OcorrenciaConta, type PagamentoConta, type Recorrencia } from './contas-a-pagar'
import { saidaServeConta, categoriaCombina } from './contas-a-pagar-extrato'
import { sugerirTrecho } from './estabelecimento'

// "É uma conta a pagar?": transformar uma saída do extrato (ou compra do cartão) numa conta a pagar. Regras puras.
//
// Três tipos de lançamento e o que o botão faz com cada um:
//  - corrente / manual, do mês atual: cria a conta e já a marca como paga, ligada ao lançamento ('paga').
//  - corrente / manual, de mês anterior: cria a conta só como modelo; ela começa no mês atual e o lançamento antigo não vira pagamento ('modelo').
//  - cartão: a conta nasce "No cartão" (o valor já está na fatura): fica na lista como lembrete e fora das somas e dos avisos ('no_cartao').

export type TipoDoLancamento = 'corrente' | 'cartao' | 'manual'
export type ModoDaConta = 'paga' | 'modelo' | 'no_cartao'

// valor sempre positivo; dia AAAA-MM-DD; grupo e sub são os do próprio lançamento (já com as regras da pessoa).
export type LancamentoDaConta = { id: string; descricao: string; valor: number; dia: string; tipo: TipoDoLancamento; grupo?: string | null; sub?: string | null }

export function modoDaConta(l: Pick<LancamentoDaConta, 'tipo' | 'dia'>, hoje: string): ModoDaConta {
  if (l.tipo === 'cartao') return 'no_cartao'
  return l.dia.slice(0, 7) === hoje.slice(0, 7) ? 'paga' : 'modelo'
}

// "Uma vez" só faz sentido quando a saída vira o pagamento daquele mês (modo 'paga'); nos outros, uma conta avulsa nasceria já atrasada ou sem o que pagar.
export function recorrenciasDoModo(modo: ModoDaConta): Recorrencia[] {
  return modo === 'paga' ? ['mensal', 'anual', 'avulsa'] : ['mensal', 'anual']
}

// O que a pessoa lê, em uma frase, antes de tocar em "Criar conta".
export function explicacaoDoModo(modo: ModoDaConta, dia: string): string {
  switch (modo) {
    case 'paga':
      return 'A conta será criada já paga, ligada a este lançamento.'
    case 'modelo': {
      const [, mes] = dia.split('-')
      return `Este lançamento é de ${mes}/${dia.slice(0, 4)}: ele serve só de modelo. A conta começa neste mês e não é marcada como paga.`
    }
    default:
      return 'Compra do cartão: a conta fica na lista como "No cartão". O valor já está na fatura, então não entra em "Falta pagar" nem nos avisos.'
  }
}

const MAX_NOME = 40

// "Pix enviado | CPFL Paulista" → "Cpfl Paulista". Sem trecho útil, usa a própria descrição.
export function nomeSugerido(descricao: string): string {
  const base = (sugerirTrecho(descricao) || descricao).replace(/\s+/g, ' ').trim()
  const capital = base.split(' ').map((p) => p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1)).join(' ')
  return capital.slice(0, MAX_NOME).trim()
}

export type RascunhoDaConta = { nome: string; grupo: string; sub: string; valor: string; recorrencia: Recorrencia; dia: string; mes: string; data: string }

// O formulário já vem preenchido: mensal, no dia e com o valor do lançamento, na categoria dele.
export function rascunhoDaConta(l: LancamentoDaConta, gruposDisponiveis: string[]): RascunhoDaConta {
  const [, mes, dia] = l.dia.split('-')
  const grupo = l.grupo && gruposDisponiveis.includes(l.grupo) ? l.grupo : ''
  return {
    nome: nomeSugerido(l.descricao),
    grupo,
    sub: grupo && l.sub ? l.sub : '',
    valor: String(l.valor).replace('.', ','),
    recorrencia: 'mensal',
    dia: String(Number(dia)),
    mes: String(Number(mes)),
    data: l.dia,
  }
}

// ---- conta que já existe e parece ser esta ----

// Só o que a tela precisa para oferecer "Vincular à conta Luz" (dá para serializar para o navegador).
export type ContaAberta = Pick<OcorrenciaConta, 'contaId' | 'competencia' | 'nome' | 'grupo' | 'sub' | 'vencimento' | 'valorEstimado'>

export type DadosDaSaida = {
  hoje: string
  // Lançamentos que já pertencem a um pagamento ou já originaram uma conta: o botão não aparece neles.
  ligadas: string[]
  // Contas do mês exibido ainda sem pagamento (as do cartão ficam de fora).
  abertas: ContaAberta[]
}

export function dadosDaSaida(contas: ContaAPagar[], pagamentos: PagamentoConta[], mes: string, hoje: string): DadosDaSaida {
  const ligadas = [...pagamentos.flatMap((p) => (p.transacaoId ? [p.transacaoId] : [])), ...contas.flatMap((c) => (c.transacaoOrigemId ? [c.transacaoOrigemId] : []))]
  const abertas = ocorrenciasDoMes(contas, pagamentos, mes, hoje)
    .filter((o) => !o.pagamento && o.situacao !== 'no_cartao')
    .map(({ contaId, competencia, nome, grupo, sub, vencimento, valorEstimado }): ContaAberta => ({ contaId, competencia, nome, grupo, sub, vencimento, valorEstimado }))
  return { hoje, ligadas, abertas }
}

export const MAX_PARECIDAS = 3

// Contas abertas do mês da saída que ela provavelmente paga (mesma regra do "Parece paga": categoria, valor e dia).
// Só para saída de conta corrente: é a que o "Vincular" sabe ligar.
export function contasParecidas(l: LancamentoDaConta, abertas: ContaAberta[]): ContaAberta[] {
  if (l.tipo !== 'corrente') return []
  const mes = l.dia.slice(0, 7)
  const saida = { id: l.id, dia: l.dia, valor: l.valor, descricao: l.descricao, grupo: l.grupo, sub: l.sub }
  return abertas
    .filter((o) => o.competencia === mes && saidaServeConta(o, saida))
    .sort((a, b) => Number(Boolean(categoriaCombina(b, saida))) - Number(Boolean(categoriaCombina(a, saida))) || Math.abs(l.valor - a.valorEstimado) - Math.abs(l.valor - b.valorEstimado))
    .slice(0, MAX_PARECIDAS)
}
