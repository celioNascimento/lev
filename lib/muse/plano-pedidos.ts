// Pedido do Muse para propor um PLANO do casal: um compromisso com valor previsto (jantar, viagem) (docs/passagem-datas-da-familia.md, PR 3).
// Só regras puras, sem banco e sem rede. Mesmo princípio dos outros pedidos: a chave do Muse NUNCA grava. Ela deixa um pedido pendente (24 h);
// quem cria o compromisso e o custo é o dono da chave, no app, com a sessão dele, e ESCOLHE ao confirmar quem vê (só ele, ou os dois adultos).
// Decisões do Célio (13/12): o valor entra só pelo pedido que ele confirma; o Muse não lê o custo dos compromissos que já existem; plano com
// valor nunca vai para os filhos; o valor do plano não entra nos totais (o custo previsto só aparece na linha do compromisso).

import type { NovoCompromisso } from '@/lib/quadro/agenda'
import { validarGrupo, validarValor } from '@/lib/financas/validar'
import { CAMPOS_DO_PEDIDO, ERRO_PEDIDO_INVALIDO, validarPedidoDeCriar, type PedidoDeCriar } from './agenda-pedidos'
import { INVISIVEIS } from './chave'
import { ERRO_VALOR_COM_CENTAVOS, resolverCategoriaDoPedido, type CategoriasConhecidas } from './conta-pedidos'

// O custo previsto do compromisso guarda só a categoria (o grupo), então o plano não tem subcategoria.
export const CAMPOS_DO_PEDIDO_DE_PLANO = [...CAMPOS_DO_PEDIDO, 'valor', 'grupo'] as const
export const ERRO_CAMPOS_PLANO = 'Só titulo, dia, horaInicio, horaFim, local, valor e grupo são aceitos.'

export type PedidoDePlano = PedidoDeCriar & { valor: number; grupo: string }

// Quem vê o plano depois de confirmado. Escolhido pelo dono no app, nunca pelo Muse. Filho nunca vê.
export type QuemVeOPlano = 'so_eu' | 'adultos'
export const QUEM_VE_OPCOES: readonly QuemVeOPlano[] = ['so_eu', 'adultos']
// Valor desconhecido ou ausente vira "só eu": na dúvida, o plano fica escondido (falha fechada).
export const quemVeDoPlano = (v: unknown): QuemVeOPlano => (v === 'adultos' ? 'adultos' : 'so_eu')

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const semInvisiveis = (v: unknown): unknown => (typeof v === 'string' ? v.replace(INVISIVEIS, ' ') : v)

// Confere só a FORMA do pedido (campos, tipos, limites e dia). A categoria existir é conferido ao propor, com as categorias da casa.
export function validarFormaDoPedidoDePlano(corpo: unknown, hoje: string): Resultado<PedidoDePlano> {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_INVALIDO }
  if (Object.keys(corpo).some((k) => !(CAMPOS_DO_PEDIDO_DE_PLANO as readonly string[]).includes(k))) return { ok: false, erro: ERRO_CAMPOS_PLANO }

  const { titulo, dia, horaInicio, horaFim, local } = corpo
  const base = validarPedidoDeCriar({ titulo, dia, horaInicio, horaFim, local }, hoje)
  if (!base.ok) return base

  // Só número (nunca texto como "1.500,00") e no máximo centavos.
  const bruto = corpo.valor
  if (typeof bruto !== 'number' || !Number.isFinite(bruto) || Math.abs(bruto * 100 - Math.round(bruto * 100)) > 1e-6) return { ok: false, erro: ERRO_VALOR_COM_CENTAVOS }
  const valor = validarValor(bruto)
  if (!valor.ok) return valor

  const grupo = validarGrupo(semInvisiveis(corpo.grupo))
  if (!grupo.ok) return grupo

  return { ok: true, valor: { ...base.valor, valor: valor.valor, grupo: grupo.valor } }
}

// Troca grupo e sub pelo nome oficial do Levia. Nome que o Levia não conhece = recusa.
export function resolverCategoriaDoPlano(p: PedidoDePlano, conhecidas: CategoriasConhecidas): Resultado<PedidoDePlano> {
  const r = resolverCategoriaDoPedido({ nome: p.titulo, valor: p.valor, vencimento: p.dia, grupo: p.grupo, sub: null }, conhecidas)
  return r.ok ? { ok: true, valor: { ...p, grupo: r.valor.grupo } } : r
}

// Ao propor: forma + categoria que existe.
export function validarPedidoDePlano(corpo: unknown, hoje: string, conhecidas: CategoriasConhecidas): Resultado<PedidoDePlano> {
  const v = validarFormaDoPedidoDePlano(corpo, hoje)
  return v.ok ? resolverCategoriaDoPlano(v.valor, conhecidas) : v
}

// O que o banco guardou de um pedido de plano. Ao confirmar, o pedido é conferido de novo: o que veio do banco não é tratado como já validado.
export function pedidoDePlanoGuardado(
  p: { titulo: string | null; dia: string | null; horaInicio: string | null; horaFim: string | null; local: string | null; valor: number | null; grupo: string | null },
  hoje: string,
): Resultado<PedidoDePlano> {
  return validarFormaDoPedidoDePlano(
    {
      titulo: p.titulo,
      dia: p.dia,
      ...(p.horaInicio === null ? {} : { horaInicio: p.horaInicio }),
      ...(p.horaFim === null ? {} : { horaFim: p.horaFim }),
      ...(p.local === null ? {} : { local: p.local }),
      valor: p.valor,
      grupo: p.grupo,
    },
    hoje,
  )
}

// O compromisso que o app cria ao confirmar. Plano com valor é SEMPRE só de adultos (filho nunca vê).
//  - "só eu": ninguém é convidado além de quem criou (`soOCriador`), então o outro adulto não vê nada (agenda, Muse dele, avisos, análise).
//  - "os dois adultos": todos os adultos da casa são convidados.
export function compromissoDoPlano(p: PedidoDePlano, quemVe: QuemVeOPlano): NovoCompromisso & { soOCriador: boolean } {
  const { titulo, dia, horaInicio, horaFim, local } = p
  return { titulo, dia, horaInicio, horaFim, local, repete: 'nao', repeteAte: null, soAdultos: true, paraTodos: quemVe === 'adultos', soOCriador: quemVe === 'so_eu' }
}

// O custo que o app grava junto: o valor por ocorrência e a categoria (o grupo, como no app).
export const custoDoPlano = (p: PedidoDePlano): { valor: number; categoria: string } => ({ valor: p.valor, categoria: p.grupo })
