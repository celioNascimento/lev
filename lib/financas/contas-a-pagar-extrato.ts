import { classificar, diaLocal } from './classificar'
import type { OcorrenciaConta } from './contas-a-pagar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Casar as contas a pagar com o que chegou no extrato. Funções puras: só sugerem; quem decide é a pessoa.
//  - "Parece paga": conta ainda não paga, com uma saída parecida no extrato (valor até 10% do estimado, até 5 dias do vencimento).
//    Se a saída é da MESMA categoria da conta, a busca se amplia: até 10 dias do vencimento e valor até 50% do estimado
//    (30% quando a conta não tem subcategoria, pois a categoria sozinha é um sinal mais fraco). Continua só sugerindo.
//  - "Parece o mesmo pagamento": conta paga em dinheiro (gasto manual criado pelo Levia) e agora o extrato trouxe uma saída
//    de valor igual, até 5 dias do dia do pagamento. Evita contar o mesmo pagamento duas vezes.

export const JANELA_DIAS_EXTRATO = 5
export const TOLERANCIA_DO_ESTIMADO = 0.1
// Com a mesma categoria (e subcategoria, se a conta tem uma), a busca é mais larga.
export const JANELA_DIAS_MESMA_CATEGORIA = 10
export const TOLERANCIA_MESMA_CATEGORIA = 0.5
export const TOLERANCIA_SO_GRUPO = 0.3
// Quantas saídas a lista "Vincular a um lançamento" mostra, e até quantos dias da data de referência ela olha.
export const MAX_CANDIDATAS = 15
export const JANELA_DIAS_CANDIDATAS = 45

// valor sempre positivo. grupo e sub são os da própria saída (já com as regras da pessoa); podem faltar.
export type SaidaDoExtrato = { id: string; dia: string; valor: number; descricao: string; grupo?: string | null; sub?: string | null }
export type Recusa = { contaId: string; competencia: string; transacaoId: string }
export type Correspondencia = {
  tipo: 'sugestao' | 'duplicidade'
  contaId: string
  competencia: string
  transacaoId: string
  descricao: string
  dia: string // dia da saída no extrato (AAAA-MM-DD)
  valor: number
}

const centavos = (n: number) => Math.round(n * 100) / 100
const diasEntre = (a: string, b: string) => Math.abs(Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000))

// Saídas de conta corrente que vieram do banco (ou do extrato importado): gasto de verdade, não manual, não escondida, não dividida.
// Compras no cartão ficam de fora (a fatura já cuida delas) e pagamentos de fatura ou dinheiro entre contas suas também.
export function saidasDoExtrato(transacoes: TransacaoBruta[], regras: RegraUsuario[] = []): SaidaDoExtrato[] {
  return transacoes.flatMap((t) => {
    if (t.contaTipo !== 'BANK' || t.manual || t.reservada || t.parte) return []
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto' || !(c.fluxo < 0)) return []
    return [{ id: t.id, dia: diaLocal(t.data), valor: centavos(-c.fluxo), descricao: t.descricao, grupo: c.grupo, sub: c.sub }]
  })
}

const igual = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').trim().toLocaleLowerCase('pt-BR') === (b ?? '').trim().toLocaleLowerCase('pt-BR') && (a ?? '').trim() !== ''

// Quão bem a categoria da saída combina com a da conta: 'exata' (grupo e sub), 'grupo' (só o grupo, quando a conta não tem sub) ou nenhuma.
export type CategoriaCombina = 'exata' | 'grupo' | null
export function categoriaCombina(conta: { grupo: string; sub: string | null }, saida: { grupo?: string | null; sub?: string | null }): CategoriaCombina {
  if (!igual(conta.grupo, saida.grupo)) return null
  if (conta.sub === null) return 'grupo'
  return igual(conta.sub, saida.sub) ? 'exata' : null
}

// A saída serve a esta conta? Cada saída tem a sua folga: larga se a categoria combina, a de sempre se não.
export function saidaServeConta(o: { grupo: string; sub: string | null; vencimento: string; valorEstimado: number }, s: SaidaDoExtrato): boolean {
  const categoria = categoriaCombina(o, s)
  const tolerancia = categoria === 'exata' ? TOLERANCIA_MESMA_CATEGORIA : categoria === 'grupo' ? TOLERANCIA_SO_GRUPO : TOLERANCIA_DO_ESTIMADO
  const janela = categoria ? JANELA_DIAS_MESMA_CATEGORIA : JANELA_DIAS_EXTRATO
  return Math.abs(s.valor - o.valorEstimado) <= o.valorEstimado * tolerancia + 0.005 && diasEntre(s.dia, o.vencimento) <= janela
}

type Pedido = {
  ocorrencias: OcorrenciaConta[]
  saidas: SaidaDoExtrato[]
  vinculadas: ReadonlySet<string> // saídas que já pertencem a algum pagamento
  recusadas: Recusa[]
}

const foiRecusada = (rs: Recusa[], o: { contaId: string; competencia: string }, id: string) =>
  rs.some((r) => r.contaId === o.contaId && r.competencia === o.competencia && r.transacaoId === id)

// Uma saída serve a uma conta só. Primeiro as duplicidades (valor exato, mais certas), depois as sugestões.
export function acharCorrespondencias({ ocorrencias, saidas, vinculadas, recusadas }: Pedido): Correspondencia[] {
  const usadas = new Set(vinculadas)
  const saida: Correspondencia[] = []
  const nova = (tipo: Correspondencia['tipo'], o: OcorrenciaConta, s: SaidaDoExtrato): Correspondencia => ({ tipo, contaId: o.contaId, competencia: o.competencia, transacaoId: s.id, descricao: s.descricao, dia: s.dia, valor: s.valor })

  for (const o of ocorrencias) {
    const p = o.pagamento
    if (!p || p.forma !== 'dinheiro' || !p.transacaoId) continue
    const achada = saidas
      .filter((s) => !usadas.has(s.id) && !foiRecusada(recusadas, o, s.id) && centavos(s.valor) === centavos(p.valorReal) && diasEntre(s.dia, p.pagoEm) <= JANELA_DIAS_EXTRATO)
      .sort((a, b) => diasEntre(a.dia, p.pagoEm) - diasEntre(b.dia, p.pagoEm))[0]
    if (achada) {
      usadas.add(achada.id)
      saida.push(nova('duplicidade', o, achada))
    }
  }

  for (const o of [...ocorrencias].sort((a, b) => (a.vencimento < b.vencimento ? -1 : 1))) {
    if (o.pagamento || o.situacao === 'no_cartao') continue
    const serve = (s: SaidaDoExtrato) => saidaServeConta(o, s)
    // Entre as que servem, a de mesma categoria vem primeiro; depois o valor mais próximo e o dia mais próximo.
    const peso = (s: SaidaDoExtrato) => (categoriaCombina(o, s) ? 0 : 1)
    const achada = saidas
      .filter((s) => !usadas.has(s.id) && !foiRecusada(recusadas, o, s.id) && serve(s))
      .sort((a, b) => peso(a) - peso(b) || Math.abs(a.valor - o.valorEstimado) - Math.abs(b.valor - o.valorEstimado) || diasEntre(a.dia, o.vencimento) - diasEntre(b.dia, o.vencimento))[0]
    if (achada) {
      usadas.add(achada.id)
      saida.push(nova('sugestao', o, achada))
    }
  }
  return saida
}

// ---- "Vincular a um lançamento": a pessoa escolhe à mão ----

export type Candidata = SaidaDoExtrato & { categoria: CategoriaCombina }

// Saídas que a pessoa pode escolher para uma conta, para vincular (conta aberta) ou para ligar um pagamento já feito pelo banco.
// Fora as que já pertencem a um pagamento. As de mesma categoria vêm primeiro; depois as mais perto da data de referência
// (o dia do pagamento, se já foi pago; senão o vencimento). Só olha até 45 dias dessa data e mostra no máximo 15.
export function candidatasParaVincular(
  o: { grupo: string; sub: string | null; vencimento: string; pagamento: { pagoEm: string } | null },
  saidas: SaidaDoExtrato[],
  vinculadas: ReadonlySet<string>,
): Candidata[] {
  const referencia = o.pagamento?.pagoEm ?? o.vencimento
  const ordem = { exata: 0, grupo: 1 }
  return saidas
    .filter((s) => !vinculadas.has(s.id) && diasEntre(s.dia, referencia) <= JANELA_DIAS_CANDIDATAS)
    .map((s): Candidata => ({ ...s, categoria: categoriaCombina(o, s) }))
    .sort((a, b) => (a.categoria ? ordem[a.categoria] : 2) - (b.categoria ? ordem[b.categoria] : 2) || diasEntre(a.dia, referencia) - diasEntre(b.dia, referencia) || a.id.localeCompare(b.id))
    .slice(0, MAX_CANDIDATAS)
}
