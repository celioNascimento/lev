// Pedido do Muse para lançar um gasto manual (docs/passagem-muse-gasto.md, PR 1). Só regras puras, sem banco e sem rede.
// Mesmo princípio dos compromissos e das contas: a chave do Muse NUNCA cria o gasto. Ela só deixa um pedido pendente (24 h); quem cria é o dono
// da chave, no app, com a sessão dele, pelo serviço de lançamentos manuais que já existe. Na dúvida, a regra recusa (falha fechada).
// Decisões do Célio (13/12): entra como gasto manual (dinheiro/débito) na Família; campos descrição, valor, data, categoria, sub e nota;
// data de hoje até 7 dias para trás (futuro recusado); duplicado só avisa na confirmação; sem teto de valor; no app só confirma ou recusa.

import { GRUPO_OUTROS } from '@/lib/financas/categorias'
import { validarDataLancamento, validarDescricaoLancamento } from '@/lib/financas/manual'
import { validarGrupo, validarNota, validarSub, validarValor } from '@/lib/financas/validar'
import { somarDias } from '@/lib/quadro/agenda'
import { INVISIVEIS } from './chave'
import { resolverCategoriaDoPedido, type CategoriasConhecidas } from './conta-pedidos'

export const CAMPOS_DO_PEDIDO_DE_GASTO = ['descricao', 'valor', 'data', 'grupo', 'sub', 'nota'] as const
export const DIAS_PARA_TRAS_DO_GASTO = 7
export const DIAS_DE_FOLGA_DA_DUPLICIDADE = 3

export const ERRO_CAMPOS_GASTO = 'Só descricao, valor, data, grupo, sub e nota são aceitos.'
export const ERRO_PEDIDO_DE_GASTO_INVALIDO = 'Pedido inválido.'
export const ERRO_VALOR_DO_GASTO = 'O valor deve ser um número em reais, com no máximo 2 casas decimais (ex.: 42.9).'
export const ERRO_DATA_DO_GASTO = 'A data deve ser AAAA-MM-DD, de hoje ou dos últimos 7 dias.'
export const ERRO_DATA_FUTURA = 'A data não pode ser no futuro.'
export const ERRO_DATA_ANTIGA = 'A data é de mais de 7 dias atrás. Lance esse gasto no Levia.'
export const ERRO_SUB_SEM_GRUPO = 'Para informar a sub, informe também o grupo.'

// grupo nulo = "Outros" (o mesmo padrão do lançamento manual feito no app). nota vazia = sem nota.
export type PedidoDeGasto = { descricao: string; valor: number; data: string; grupo: string | null; sub: string | null; nota: string }

const semInvisiveis = (v: unknown): unknown => (typeof v === 'string' ? v.replace(INVISIVEIS, ' ') : v)
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const DATA = /^\d{4}-\d{2}-\d{2}$/
const dataReal = (d: string): boolean => DATA.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d
const vazio = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'string' && v.trim() === '')

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

// O que o serviço de lançamentos manuais recebe: sempre gasto, na categoria pedida (ou "Outros").
export const entradaDoGasto = (p: PedidoDeGasto) => ({ descricao: p.descricao, valor: p.valor, tipo: 'gasto' as const, data: p.data, grupo: p.grupo ?? GRUPO_OUTROS, sub: p.sub, nota: p.nota })

// Confere só a FORMA do pedido. Não olha se a categoria existe (isso é ao propor, com as categorias da casa). `hoje` é AAAA-MM-DD no fuso da família.
export function validarFormaDoPedidoDeGasto(corpo: unknown, hoje: string, diasParaTras: number = DIAS_PARA_TRAS_DO_GASTO): Resultado<PedidoDeGasto> {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_DE_GASTO_INVALIDO }
  if (Object.keys(corpo).some((k) => !(CAMPOS_DO_PEDIDO_DE_GASTO as readonly string[]).includes(k))) return { ok: false, erro: ERRO_CAMPOS_GASTO }

  const descricao = validarDescricaoLancamento(semInvisiveis(corpo.descricao))
  if (!descricao.ok) return descricao

  // Só número (nunca texto como "1.500,00", que muda de sentido conforme o país) e no máximo centavos.
  const bruto = corpo.valor
  if (typeof bruto !== 'number' || !Number.isFinite(bruto) || Math.abs(bruto * 100 - Math.round(bruto * 100)) > 1e-6) return { ok: false, erro: ERRO_VALOR_DO_GASTO }
  const valor = validarValor(bruto)
  if (!valor.ok) return valor

  // Sem data = hoje. Com data: tem de existir, não ser futura e ter no máximo 7 dias.
  let data = hoje
  if (corpo.data !== undefined && corpo.data !== null) {
    if (typeof corpo.data !== 'string' || !dataReal(corpo.data)) return { ok: false, erro: ERRO_DATA_DO_GASTO }
    const d = validarDataLancamento(corpo.data, hoje)
    if (!d.ok) return { ok: false, erro: corpo.data > hoje ? ERRO_DATA_FUTURA : d.erro }
    if (corpo.data < somarDias(hoje, -diasParaTras)) return { ok: false, erro: ERRO_DATA_ANTIGA }
    data = corpo.data
  }

  const temGrupo = !vazio(corpo.grupo)
  const temSub = !vazio(corpo.sub)
  if (temSub && !temGrupo) return { ok: false, erro: ERRO_SUB_SEM_GRUPO }
  let grupo: string | null = null
  let sub: string | null = null
  if (temGrupo) {
    const g = validarGrupo(semInvisiveis(corpo.grupo))
    if (!g.ok) return g
    grupo = g.valor
    const s = validarSub(semInvisiveis(corpo.sub))
    if (!s.ok) return s
    sub = s.valor
  }

  const nota = validarNota(semInvisiveis(corpo.nota))
  if (!nota.ok) return nota

  return { ok: true, valor: { descricao: descricao.valor, valor: valor.valor, data, grupo, sub, nota: nota.valor } }
}

// Troca grupo e sub pelo nome oficial do Levia (sem diferenciar maiúsculas e acentos). Nome que o Levia não conhece = recusa. Sem grupo, nada a trocar.
export function resolverCategoriaDoGasto(p: PedidoDeGasto, conhecidas: CategoriasConhecidas): Resultado<PedidoDeGasto> {
  if (p.grupo === null) return { ok: true, valor: p }
  const r = resolverCategoriaDoPedido({ nome: p.descricao, valor: p.valor, vencimento: p.data, grupo: p.grupo, sub: p.sub }, conhecidas)
  return r.ok ? { ok: true, valor: { ...p, grupo: r.valor.grupo, sub: r.valor.sub } } : r
}

// Ao propor: forma + categoria que existe.
export function validarPedidoDeGasto(corpo: unknown, hoje: string, conhecidas: CategoriasConhecidas): Resultado<PedidoDeGasto> {
  const v = validarFormaDoPedidoDeGasto(corpo, hoje)
  return v.ok ? resolverCategoriaDoGasto(v.valor, conhecidas) : v
}

// O que o banco guardou de um pedido de gasto (colunas já lidas). Ao confirmar, o pedido é conferido de novo: o que veio do banco não é tratado como já validado.
// O pedido vale 24 h, então a data pode ter ficado 1 dia mais velha desde que foi proposto: ao confirmar, a janela é de 8 dias, não de 7.
export function pedidoDeGastoGuardado(
  p: { titulo: string | null; valor: number | null; dia: string | null; grupo: string | null; sub: string | null; nota: string | null },
  hoje: string,
): Resultado<PedidoDeGasto> {
  return validarFormaDoPedidoDeGasto(
    { descricao: p.titulo, valor: p.valor, data: p.dia, ...(p.grupo === null ? {} : { grupo: p.grupo }), ...(p.sub === null ? {} : { sub: p.sub }), ...(p.nota === null ? {} : { nota: p.nota }) },
    hoje,
    DIAS_PARA_TRAS_DO_GASTO + 1,
  )
}

// ---------- Duplicidade (só avisa; nunca bloqueia) ----------

export type GastoExistente = { valor: number; dia: string }

const centavos = (v: number): number => Math.round(Math.abs(v) * 100)
const diasEntre = (a: string, b: string): number => Math.abs(Math.round((new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86_400_000))

// Quantos gastos já lançados (manuais ou de extrato) têm o mesmo valor e até 3 dias de diferença da data do pedido.
export function contarGastosParecidos(p: Pick<PedidoDeGasto, 'valor' | 'data'>, existentes: readonly GastoExistente[]): number {
  const alvo = centavos(p.valor)
  return existentes.filter((g) => centavos(g.valor) === alvo && diasEntre(g.dia, p.data) <= DIAS_DE_FOLGA_DA_DUPLICIDADE).length
}

export const AVISO_GASTO_PARECIDO = 'Parece já lançado: há um gasto de mesmo valor em data próxima. Confira antes de confirmar.'
