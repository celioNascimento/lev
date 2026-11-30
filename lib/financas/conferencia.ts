import { diaLocal, fluxoNormalizado, horaDoLancamento, normalizarTexto, classificar } from './classificar'
import type { TransacaoBruta } from './tipos'

// Conferência: procura lançamentos que podem estar errados e prejudicar a confiança nos números.
// Função pura. Quem escreveu uma observação na compra já conferiu: ela sai da lista.

export type TipoAlerta = 'duplicada' | 'sinal' | 'pagamento_sem_par' | 'data_futura' | 'valor_zero'

export type Alerta = {
  chave: string
  tipo: TipoAlerta
  titulo: string
  motivo: string
  // Compras envolvidas, para mostrar e para a pessoa abrir no extrato.
  itens: { id: string; descricao: string; valor: number; dia: string; hora?: string | null; contaTipo: 'BANK' | 'CREDIT' }[]
}

const TITULOS: Record<TipoAlerta, string> = {
  duplicada: 'Possível lançamento repetido',
  sinal: 'Sinal estranho',
  pagamento_sem_par: 'Pagamento de fatura sem par',
  data_futura: 'Data no futuro',
  valor_zero: 'Valor zerado',
}

// Dias de diferença aceitos entre o pagamento na conta e o recebimento no cartão.
const FOLGA_PAGAMENTO_DIAS = 3

const centavos = (n: number) => Math.round(n * 100) / 100
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000

function item(t: TransacaoBruta) {
  return { id: t.id, descricao: t.descricao, valor: centavos(fluxoNormalizado(t)), dia: diaLocal(t.data), hora: horaDoLancamento(t), contaTipo: t.contaTipo }
}

function alerta(tipo: TipoAlerta, chave: string, motivo: string, ts: TransacaoBruta[]): Alerta {
  return { chave: `${tipo}:${chave}`, tipo, titulo: TITULOS[tipo], motivo, itens: ts.map(item) }
}

// Em conta corrente, saída é negativa; no cartão, compra é positiva. O `tipo` do Pluggy diz o lado.
function sinalCoerente(t: TransacaoBruta): boolean {
  const saida = t.tipo === 'DEBIT'
  const fluxo = fluxoNormalizado(t)
  return saida ? fluxo < 0 : fluxo > 0
}

export function conferirLancamentos(transacoes: TransacaoBruta[], hoje: string): Alerta[] {
  // Com observação, a pessoa já olhou.
  const abertas = transacoes.filter((t) => !t.nota || t.nota.trim() === '')
  const alertas: Alerta[] = []

  for (const t of abertas) {
    if (t.valor === 0) alertas.push(alerta('valor_zero', t.id, 'O valor veio zerado.', [t]))
    else if (!sinalCoerente(t)) {
      alertas.push(alerta('sinal', t.id, t.tipo === 'DEBIT' ? 'Está marcada como saída, mas o valor entrou.' : 'Está marcada como entrada, mas o valor saiu.', [t]))
    }
    if (diaLocal(t.data) > hoje) alertas.push(alerta('data_futura', t.id, 'A data é depois de hoje.', [t]))
  }

  // Repetidas: mesma conta, mesmo texto, mesmo valor e mesmo dia. Pode ser compra repetida de verdade.
  const grupos = new Map<string, TransacaoBruta[]>()
  for (const t of abertas) {
    if (t.valor === 0 || t.manual) continue
    const k = [t.contaTipo, normalizarTexto(t.descricao), centavos(t.valor), diaLocal(t.data)].join('|')
    grupos.set(k, [...(grupos.get(k) ?? []), t])
  }
  for (const [k, lista] of grupos) {
    if (lista.length < 2) continue
    const horas = lista.map((t) => horaDoLancamento(t)).filter((h): h is string => h !== null).sort()
    const quando = horas.length === lista.length ? ` (às ${horas.join(', ')})` : ''
    alertas.push(alerta('duplicada', k, `${lista.length} lançamentos iguais no mesmo dia${quando}. Se forem compras diferentes, escreva uma observação em uma delas.`, lista))
  }

  // Pagamento de fatura: a saída na conta deve ter um "pagamento recebido" no cartão, e vice-versa.
  // Só cobra quando o outro lado já tinha dados naquela data.
  const pagamentos = transacoes.filter((t) => classificar(t).natureza === 'pagamento_fatura' && !t.manual)
  const naConta = pagamentos.filter((t) => t.contaTipo === 'BANK')
  const noCartao = pagamentos.filter((t) => t.contaTipo === 'CREDIT')
  const primeiroDia = (lista: TransacaoBruta[]) => lista.map((t) => diaLocal(t.data)).sort()[0] ?? null
  const inicioConta = primeiroDia(transacoes.filter((t) => t.contaTipo === 'BANK'))
  const inicioCartao = primeiroDia(transacoes.filter((t) => t.contaTipo === 'CREDIT'))

  const casados = new Set<string>()
  const semPar: TransacaoBruta[] = []
  for (const p of naConta) {
    const par = noCartao.find((c) => !casados.has(c.id) && Math.abs(c.valor) === Math.abs(p.valor) && diasEntre(diaLocal(c.data), diaLocal(p.data)) <= FOLGA_PAGAMENTO_DIAS)
    if (par) casados.add(par.id)
    else semPar.push(p)
  }
  const revisado = (t: TransacaoBruta) => Boolean(t.nota && t.nota.trim() !== '')
  for (const p of semPar) {
    if (revisado(p) || !inicioCartao || diaLocal(p.data) < inicioCartao) continue
    alertas.push(alerta('pagamento_sem_par', p.id, 'Saiu da conta, mas o cartão não mostra o pagamento recebido.', [p]))
  }
  for (const c of noCartao) {
    if (casados.has(c.id) || revisado(c) || !inicioConta || diaLocal(c.data) < inicioConta) continue
    alertas.push(alerta('pagamento_sem_par', c.id, 'O cartão recebeu um pagamento que não aparece como saída na conta.', [c]))
  }

  return alertas.sort((a, b) => (a.itens[0]?.dia < b.itens[0]?.dia ? 1 : -1))
}
