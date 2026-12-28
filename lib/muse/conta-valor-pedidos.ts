// Pedido do Claude para mudar o valor de uma conta a pagar que já existe (docs/passagem-contas-valor-do-mes.md, PR 2). Só regras puras.
// Mesmo princípio dos outros pedidos: a conexão do Claude NUNCA muda a conta. Ela só deixa um pedido pendente (24 h); quem muda é o dono,
// no app, com a sessão dele, pelo serviço de contas a pagar que já existe. Na dúvida, a regra recusa (falha fechada).
// Decisões do Célio (28/12): cada pedido escolhe o alcance ("mes" = só aquele mês, como "Valor deste mês"; "conta" = o valor estimado da conta,
// que vale para todos os meses sem valor próprio); só o valor muda, nunca o vencimento; só o Claude propõe (o Muse não).

import { validarValorDoMes, valorNoMes, type ContaAPagar } from '@/lib/financas/contas-a-pagar'
import { mesValido } from '@/lib/financas/periodo'
import { validarValor } from '@/lib/financas/validar'

export const CAMPOS_DO_PEDIDO_DE_VALOR = ['id', 'valor', 'alcance'] as const
export const ALCANCES = ['mes', 'conta'] as const
export type AlcanceDoValor = (typeof ALCANCES)[number]

export const ERRO_CAMPOS_VALOR = 'Só id, valor e alcance são aceitos.'
export const ERRO_PEDIDO_DE_VALOR_INVALIDO = 'Pedido inválido.'
export const ERRO_ID_DA_CONTA = 'Use o id da conta como veio em ver_contas_a_pagar (conta:<id>:<AAAA-MM>).'
export const ERRO_VALOR_EM_REAIS = 'O valor deve ser um número em reais, com no máximo 2 casas decimais (ex.: 236.55).'
export const ERRO_ALCANCE = 'Informe o alcance: "mes" (só aquele mês) ou "conta" (o valor estimado, para todos os meses sem valor próprio).'
export const ERRO_AVULSA_SO_CONTA = 'Conta avulsa tem um mês só. Use o alcance "conta".'
export const ERRO_MESMO_VALOR = 'A conta já está com esse valor. Nada a propor.'

// O que o Claude pediu, já conferido na forma. `competencia` é o mês do id (AAAA-MM).
export type FormaDoPedidoDeValor = { contaId: string; competencia: string; alcance: AlcanceDoValor; valor: number }

// O que o banco guarda. `competencia` só no alcance "mes". `valorAnterior` é o valor que vale hoje (o do mês ou o estimado): na confirmação,
// se a conta já não estiver com ele, o pedido não aplica (alguém mudou a conta depois do pedido). `nome` é o nome da conta na hora do pedido.
export type PedidoDeValorDaConta = { contaId: string; competencia: string | null; alcance: AlcanceDoValor; valor: number; valorAnterior: number; nome: string }

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const ID_DA_CONTA = /^conta:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):(\d{4}-\d{2})$/i
const temCentavosDemais = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) > 1e-6

// Só número (nunca texto como "1.500,00", que muda de sentido conforme o país) e no máximo centavos.
function valorDoPedido(bruto: unknown): Resultado<number> {
  if (typeof bruto !== 'number' || !Number.isFinite(bruto) || temCentavosDemais(bruto)) return { ok: false, erro: ERRO_VALOR_EM_REAIS }
  return validarValor(bruto)
}

// Confere só a FORMA (campos, id, valor e alcance). A conta existir, ser da casa e o mês valer é conferido ao propor, com a conta lida do banco.
export function validarFormaDoPedidoDeValor(corpo: unknown): Resultado<FormaDoPedidoDeValor> {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_DE_VALOR_INVALIDO }
  if (Object.keys(corpo).some((k) => !(CAMPOS_DO_PEDIDO_DE_VALOR as readonly string[]).includes(k))) return { ok: false, erro: ERRO_CAMPOS_VALOR }
  const m = typeof corpo.id === 'string' ? ID_DA_CONTA.exec(corpo.id.trim()) : null
  if (!m || !mesValido(m[2])) return { ok: false, erro: ERRO_ID_DA_CONTA }
  const valor = valorDoPedido(corpo.valor)
  if (!valor.ok) return valor
  if (corpo.alcance !== 'mes' && corpo.alcance !== 'conta') return { ok: false, erro: ERRO_ALCANCE }
  return { ok: true, valor: { contaId: m[1].toLowerCase(), competencia: m[2], alcance: corpo.alcance, valor: valor.valor } }
}

// Com a conta lida do banco (já com os valores de cada mês) e se o mês já foi pago: monta o pedido ou recusa.
// "mes" segue a mesma regra de "Valor deste mês" no app (mensal ou anual, mês em que vence, não pago, até 12 meses à frente).
export function resolverPedidoDeValor(f: FormaDoPedidoDeValor, conta: ContaAPagar, e: { paga: boolean; hoje: string }): Resultado<PedidoDeValorDaConta> {
  if (f.alcance === 'conta') {
    if (f.valor === conta.valorEstimado) return { ok: false, erro: ERRO_MESMO_VALOR }
    return { ok: true, valor: { contaId: conta.id, competencia: null, alcance: 'conta', valor: f.valor, valorAnterior: conta.valorEstimado, nome: conta.nome } }
  }
  if (conta.recorrencia === 'avulsa') return { ok: false, erro: ERRO_AVULSA_SO_CONTA }
  const v = validarValorDoMes(conta, f.competencia, f.valor, e)
  if (!v.ok) return v
  const anterior = valorNoMes(conta, f.competencia)
  if (f.valor === anterior) return { ok: false, erro: ERRO_MESMO_VALOR }
  return { ok: true, valor: { contaId: conta.id, competencia: f.competencia, alcance: 'mes', valor: f.valor, valorAnterior: anterior, nome: conta.nome } }
}

// O que o banco guardou (colunas já lidas). Ao confirmar, o pedido é conferido de novo: o que veio do banco não é tratado como já validado.
export function pedidoDeValorGuardado(p: { contaId: string | null; competencia: string | null; alcance: string | null; valor: number | null; valorAnterior: number | null; titulo: string | null }): Resultado<PedidoDeValorDaConta> {
  if (!p.contaId || (p.alcance !== 'mes' && p.alcance !== 'conta') || !p.titulo) return { ok: false, erro: ERRO_PEDIDO_DE_VALOR_INVALIDO }
  if (p.alcance === 'mes' ? !mesValido(p.competencia) : p.competencia !== null) return { ok: false, erro: ERRO_PEDIDO_DE_VALOR_INVALIDO }
  const valor = valorDoPedido(p.valor)
  if (!valor.ok) return valor
  const anterior = valorDoPedido(p.valorAnterior)
  if (!anterior.ok) return { ok: false, erro: ERRO_PEDIDO_DE_VALOR_INVALIDO }
  return { ok: true, valor: { contaId: p.contaId, competencia: p.competencia, alcance: p.alcance, valor: valor.valor, valorAnterior: anterior.valor, nome: p.titulo } }
}
