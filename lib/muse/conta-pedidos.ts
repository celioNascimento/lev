// Pedido do Muse para criar uma conta a pagar avulsa (docs/passagem-muse-orcamento.md, PR 4). Só regras puras, sem banco e sem rede.
// Mesmo princípio dos compromissos: a chave do Muse NUNCA cria a conta. Ela só deixa um pedido pendente (24 h); quem cria é o dono da chave,
// no app, com a sessão dele, pelo serviço de contas a pagar que já existe. Na dúvida, a regra recusa (falha fechada).
// Decisões do Célio (12/12): só avulsa (uma data de vencimento); categoria (grupo e sub) tem de existir no Levia; vencimento no passado é recusado
// (hoje vale); no app só confirma ou recusa, sem editar. A conta nasce solta: sem ligação com nenhum compromisso.

import { validarNovaConta } from '@/lib/financas/contas-a-pagar'
import { subcategoriasDoGrupo } from '@/lib/financas/subcategorias'
import { validarNomeConta } from '@/lib/financas/manual'
import { validarGrupo, validarSub, validarValor } from '@/lib/financas/validar'
import { INVISIVEIS } from './chave'
import { acharCategoria } from './orcamento'

export const CAMPOS_DO_PEDIDO_DE_CONTA = ['nome', 'valor', 'vencimento', 'grupo', 'sub'] as const

export const ERRO_CAMPOS_CONTA = 'Só nome, valor, vencimento, grupo e sub são aceitos.'
export const ERRO_PEDIDO_DE_CONTA_INVALIDO = 'Pedido inválido.'
export const ERRO_VALOR_COM_CENTAVOS = 'O valor deve ser um número em reais, com no máximo 2 casas decimais (ex.: 150.5).'
export const ERRO_VENCIMENTO = 'O vencimento deve ser uma data AAAA-MM-DD.'
export const ERRO_VENCIMENTO_PASSADO = 'O vencimento já passou. Use hoje ou uma data futura.'
export const ERRO_GRUPO_DESCONHECIDO = 'Categoria desconhecida. Use o nome de uma categoria do Levia, como em /api/muse/orcamentos.'
export const ERRO_SUB_DESCONHECIDA = 'Subcategoria desconhecida para esta categoria. Omita a sub ou use uma que já exista no Levia.'

export type PedidoDeConta = { nome: string; valor: number; vencimento: string; grupo: string; sub: string | null }

// As categorias que o Levia conhece para a casa: os grupos (do Levia e criados pela casa) e as regras, de onde vêm as subcategorias criadas.
export type CategoriasConhecidas = { grupos: readonly string[]; regras: readonly { grupo: string; sub?: string }[] }

const semInvisiveis = (v: unknown): unknown => (typeof v === 'string' ? v.replace(INVISIVEIS, ' ') : v)
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const DATA = /^\d{4}-\d{2}-\d{2}$/
const dataReal = (d: string): boolean => DATA.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

// O que o serviço de contas a pagar recebe: sempre avulsa, com a data do vencimento.
export const entradaDaConta = (p: PedidoDeConta) => ({ nome: p.nome, grupo: p.grupo, sub: p.sub, recorrencia: 'avulsa' as const, data: p.vencimento, valorEstimado: p.valor })

// Confere só a FORMA do pedido (campos, tipos, limites e data). Não olha se a categoria existe: isso é conferido ao propor (com as categorias da casa).
// `hoje` é AAAA-MM-DD no fuso da família; o dia de hoje ainda vale.
export function validarFormaDoPedidoDeConta(corpo: unknown, hoje: string): Resultado<PedidoDeConta> {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_DE_CONTA_INVALIDO }
  if (Object.keys(corpo).some((k) => !(CAMPOS_DO_PEDIDO_DE_CONTA as readonly string[]).includes(k))) return { ok: false, erro: ERRO_CAMPOS_CONTA }

  const nome = validarNomeConta(semInvisiveis(corpo.nome))
  if (!nome.ok) return nome

  // Só número (nunca texto como "1.500,00", que muda de sentido conforme o país) e no máximo centavos.
  const bruto = corpo.valor
  if (typeof bruto !== 'number' || !Number.isFinite(bruto) || Math.abs(bruto * 100 - Math.round(bruto * 100)) > 1e-6) return { ok: false, erro: ERRO_VALOR_COM_CENTAVOS }
  const valor = validarValor(bruto)
  if (!valor.ok) return valor

  const vencimento = corpo.vencimento
  if (typeof vencimento !== 'string' || !dataReal(vencimento)) return { ok: false, erro: ERRO_VENCIMENTO }
  if (vencimento < hoje) return { ok: false, erro: ERRO_VENCIMENTO_PASSADO }

  const grupo = validarGrupo(semInvisiveis(corpo.grupo))
  if (!grupo.ok) return grupo
  const sub = validarSub(semInvisiveis(corpo.sub))
  if (!sub.ok) return sub

  const pedido: PedidoDeConta = { nome: nome.valor, valor: valor.valor, vencimento, grupo: grupo.valor, sub: sub.valor }
  // Ensaio com a mesma regra que cria a conta de verdade: o que passa aqui não falha ao confirmar (ex.: data longe demais).
  const ensaio = validarNovaConta(entradaDaConta(pedido), hoje)
  return ensaio.ok ? { ok: true, valor: pedido } : { ok: false, erro: ensaio.erro }
}

// Troca grupo e sub pelo nome oficial do Levia (sem diferenciar maiúsculas e acentos). Nome que o Levia não conhece = recusa.
export function resolverCategoriaDoPedido(p: PedidoDeConta, conhecidas: CategoriasConhecidas): Resultado<PedidoDeConta> {
  const grupo = acharCategoria(p.grupo, conhecidas.grupos)
  if (!grupo) return { ok: false, erro: ERRO_GRUPO_DESCONHECIDO }
  if (p.sub === null) return { ok: true, valor: { ...p, grupo } }
  const sub = acharCategoria(p.sub, subcategoriasDoGrupo(grupo, [...conhecidas.regras]))
  if (!sub) return { ok: false, erro: ERRO_SUB_DESCONHECIDA }
  return { ok: true, valor: { ...p, grupo, sub } }
}

// Ao propor: forma + categoria que existe.
export function validarPedidoDeConta(corpo: unknown, hoje: string, conhecidas: CategoriasConhecidas): Resultado<PedidoDeConta> {
  const v = validarFormaDoPedidoDeConta(corpo, hoje)
  return v.ok ? resolverCategoriaDoPedido(v.valor, conhecidas) : v
}

// O que o banco guardou de um pedido de conta (colunas já lidas). Ao confirmar, o pedido é conferido de novo: o que veio do banco não é tratado como já validado.
export function pedidoDeContaGuardado(p: { titulo: string | null; valor: number | null; dia: string | null; grupo: string | null; sub: string | null }, hoje: string): Resultado<PedidoDeConta> {
  return validarFormaDoPedidoDeConta({ nome: p.titulo, valor: p.valor, vencimento: p.dia, grupo: p.grupo, ...(p.sub === null ? {} : { sub: p.sub }) }, hoje)
}
