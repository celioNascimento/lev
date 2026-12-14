// Pedidos do Muse para veículos: km, abastecimento, serviço feito e vencimento pago (docs/passagem-muse-veiculos-escrita.md, PR 1).
// Só regras puras, sem banco e sem rede. Mesmo princípio do gasto: a chave do Muse NUNCA grava no veículo. Ela só deixa um pedido pendente (24 h);
// quem grava é o dono da chave, no app, com a sessão dele, pelos serviços de veículos que já existem. Na dúvida, a regra recusa (falha fechada).
// Decisões do Célio (13/12): só veículo ativo da Família, identificado pelo apelido; valor em R$ opcional (vira gasto em dinheiro ao confirmar);
// data de hoje até 7 dias para trás (futuro recusado); serviço aceita itens do plano e UM item fora da lista; vencimento pago = renovar com nova data;
// no app só confirma ou recusa.

import { normalizarTexto } from '@/lib/financas/classificar'
import { somarDias } from '@/lib/quadro/agenda'
import { ehTipoDoVeiculo, tipoDoGasto, type TipoVencimento } from '@/lib/veiculos/vencimentos'
import type { TipoGasto } from '@/lib/veiculos/gastos'
import { validarKm, validarNomeItem, validarNomeVencimento, validarQuantidade, validarTanqueCheio, validarApelidoVeiculo, validarDataVencimento } from '@/lib/veiculos/validar'
import { validarValor } from '@/lib/financas/validar'
import { INVISIVEIS } from './chave'
import { ERRO_VALOR_DO_GASTO } from './gasto-pedidos'

export const ACOES_DE_VEICULO = ['km', 'abastecimento', 'servico', 'vencimento'] as const
export type AcaoDeVeiculo = (typeof ACOES_DE_VEICULO)[number]

export const CAMPOS_DO_PEDIDO_DE_VEICULO: Record<AcaoDeVeiculo, readonly string[]> = {
  km: ['apelido', 'km'],
  abastecimento: ['apelido', 'data', 'quantidade', 'km', 'tanqueCheio', 'valor'],
  servico: ['apelido', 'data', 'km', 'itens', 'valor'],
  vencimento: ['apelido', 'tipo', 'nome', 'novaData', 'valor'],
}

export const DIAS_PARA_TRAS_DO_REGISTRO = 7
export const MAX_ITENS_DO_PEDIDO_DE_SERVICO = 12

export const ERRO_PEDIDO_DE_VEICULO_INVALIDO = 'Pedido inválido.'
export const ERRO_APELIDO_DO_PEDIDO = 'Informe o apelido do veículo, como em /api/muse/veiculos.'
export const ERRO_KM_DO_PEDIDO = 'O km deve ser um número inteiro do painel (ex.: 48200).'
export const ERRO_QUANTIDADE_DO_PEDIDO = 'A quantidade deve ser um número (litros, ou kWh no elétrico).'
export const ERRO_DATA_DO_REGISTRO = 'A data deve ser AAAA-MM-DD, de hoje ou dos últimos 7 dias.'
export const ERRO_DATA_FUTURA_DO_REGISTRO = 'A data não pode ser no futuro.'
export const ERRO_DATA_ANTIGA_DO_REGISTRO = 'A data é de mais de 7 dias atrás. Registre isso no Levia.'
export const ERRO_ITENS_DO_PEDIDO = 'Informe de 1 a 12 itens do serviço, em texto (ex.: ["Óleo e filtro"]).'
export const ERRO_ITEM_FORA_DA_LISTA = 'Só um item fora da lista do veículo é aceito por serviço. Os demais precisam ser itens do plano dele.'
export const ERRO_TIPO_DO_VENCIMENTO = 'O tipo deve ser ipva, licenciamento, seguro ou outro. A CNH não passa pelo Muse.'
export const ERRO_NOME_SO_NO_OUTRO = 'O nome só vale para o tipo outro.'
export const ERRO_NOVA_DATA = 'Informe novaData como AAAA-MM-DD, entre 1950 e 2100.'
export const ERRO_CONTA_ABERTA =
  'Esse vencimento tem uma conta a pagar aberta. Pague em Contas: ao pagar, o Levia já mostra o vencimento como pago.'

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

const semInvisiveis = (v: unknown): unknown => (typeof v === 'string' ? v.replace(INVISIVEIS, ' ') : v)
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const DATA = /^\d{4}-\d{2}-\d{2}$/
const dataReal = (d: string): boolean => DATA.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d
const vazio = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'string' && v.trim() === '')
const dataBR = (d: string): string => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`

// ---------- Peças comuns ----------

function lista(campos: readonly string[]): string {
  return campos.length <= 1 ? campos.join('') : `${campos.slice(0, -1).join(', ')} e ${campos[campos.length - 1]}`
}

export const erroDeCampos = (acao: AcaoDeVeiculo): string => `Só ${lista(CAMPOS_DO_PEDIDO_DE_VEICULO[acao])} são aceitos.`

// Corpo tem de ser um objeto e só com os campos da ação (qualquer extra, como casaId ou veiculoId, é recusado).
function corpoConhecido(corpo: unknown, acao: AcaoDeVeiculo): Resultado<Record<string, unknown>> {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_DE_VEICULO_INVALIDO }
  if (Object.keys(corpo).some((k) => !CAMPOS_DO_PEDIDO_DE_VEICULO[acao].includes(k))) return { ok: false, erro: erroDeCampos(acao) }
  return { ok: true, valor: corpo }
}

function apelidoDoCorpo(corpo: Record<string, unknown>): Resultado<string> {
  if (typeof corpo.apelido !== 'string') return { ok: false, erro: ERRO_APELIDO_DO_PEDIDO }
  const a = validarApelidoVeiculo(semInvisiveis(corpo.apelido))
  return a.ok ? a : { ok: false, erro: ERRO_APELIDO_DO_PEDIDO }
}

// Só número inteiro (nunca texto como "48.200", que muda de sentido conforme o país).
function kmDoCorpo(v: unknown): Resultado<number> {
  if (typeof v !== 'number' || !Number.isInteger(v)) return { ok: false, erro: ERRO_KM_DO_PEDIDO }
  return validarKm(v)
}

// Valor em R$ opcional: sem valor = nulo (o registro fica sem gasto). Com valor: só número, maior que zero, no máximo centavos.
function valorOpcionalDoCorpo(v: unknown): Resultado<number | null> {
  if (v === undefined || v === null) return { ok: true, valor: null }
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) return { ok: false, erro: ERRO_VALOR_DO_GASTO }
  return validarValor(v)
}

// Sem data = hoje. Com data: tem de existir, não ser futura e ter no máximo `diasParaTras` dias.
function dataDoCorpo(v: unknown, hoje: string, diasParaTras: number): Resultado<string> {
  if (v === undefined || v === null) return { ok: true, valor: hoje }
  if (typeof v !== 'string' || !dataReal(v)) return { ok: false, erro: ERRO_DATA_DO_REGISTRO }
  if (v > hoje) return { ok: false, erro: ERRO_DATA_FUTURA_DO_REGISTRO }
  if (v < somarDias(hoje, -diasParaTras)) return { ok: false, erro: ERRO_DATA_ANTIGA_DO_REGISTRO }
  return { ok: true, valor: v }
}

// ---------- Veículo pelo apelido ----------

// O Muse só conhece o apelido (de /api/muse/veiculos). Tem de casar com exatamente um veículo ATIVO, sem olhar maiúsculas e acentos.
// `ativos` é a lista de veículos ativos da casa Família; quem chama nunca passa arquivado, mas a regra também confere.
export function acharVeiculoPorApelido<T extends { apelido: string; arquivado?: boolean }>(apelido: string, ativos: readonly T[]): Resultado<T> {
  const doMuse = ativos.filter((v) => !v.arquivado)
  const alvo = normalizarTexto(apelido.replace(/\s+/g, ' '))
  const achados = doMuse.filter((v) => normalizarTexto(v.apelido.replace(/\s+/g, ' ')) === alvo)
  if (achados.length === 1) return { ok: true, valor: achados[0] }
  const apelidos = doMuse.map((v) => v.apelido).join(', ')
  if (achados.length > 1) return { ok: false, erro: `Mais de um veículo tem esse apelido. Use o apelido exato: ${apelidos}.` }
  return { ok: false, erro: doMuse.length === 0 ? 'Não há veículo ativo na Família.' : `Veículo não encontrado. Apelidos: ${apelidos}.` }
}

// ---------- Km ----------

// A leitura entra com a data de hoje (o Muse não informa data).
export type PedidoDeKm = { apelido: string; km: number; data: string }

export function validarFormaDoPedidoDeKm(corpo: unknown, hoje: string): Resultado<PedidoDeKm> {
  const c = corpoConhecido(corpo, 'km')
  if (!c.ok) return c
  const apelido = apelidoDoCorpo(c.valor)
  if (!apelido.ok) return apelido
  const km = kmDoCorpo(c.valor.km)
  if (!km.ok) return km
  return { ok: true, valor: { apelido: apelido.valor, km: km.valor, data: hoje } }
}

// ---------- Abastecimento ----------

export type PedidoDeAbastecimento = { apelido: string; data: string; quantidade: number; km: number; tanqueCheio: boolean; valor: number | null }

// `unidade` vem do combustível do veículo (kWh no elétrico); só muda a mensagem de erro.
export function validarFormaDoPedidoDeAbastecimento(
  corpo: unknown,
  hoje: string,
  opcoes: { unidade?: 'L' | 'kWh'; diasParaTras?: number } = {},
): Resultado<PedidoDeAbastecimento> {
  const c = corpoConhecido(corpo, 'abastecimento')
  if (!c.ok) return c
  const apelido = apelidoDoCorpo(c.valor)
  if (!apelido.ok) return apelido
  const data = dataDoCorpo(c.valor.data, hoje, opcoes.diasParaTras ?? DIAS_PARA_TRAS_DO_REGISTRO)
  if (!data.ok) return data
  if (typeof c.valor.quantidade !== 'number') return { ok: false, erro: ERRO_QUANTIDADE_DO_PEDIDO }
  const quantidade = validarQuantidade(c.valor.quantidade, opcoes.unidade ?? 'L')
  if (!quantidade.ok) return quantidade
  const km = kmDoCorpo(c.valor.km)
  if (!km.ok) return km
  const tanque = validarTanqueCheio(c.valor.tanqueCheio)
  if (!tanque.ok) return tanque
  const valor = valorOpcionalDoCorpo(c.valor.valor)
  if (!valor.ok) return valor
  return { ok: true, valor: { apelido: apelido.valor, data: data.valor, quantidade: quantidade.valor, km: km.valor, tanqueCheio: tanque.valor, valor: valor.valor } }
}

// ---------- Serviço feito ----------

export type PedidoDeServico = { apelido: string; data: string; km: number; itens: string[]; valor: number | null }

export function validarFormaDoPedidoDeServico(corpo: unknown, hoje: string, diasParaTras: number = DIAS_PARA_TRAS_DO_REGISTRO): Resultado<PedidoDeServico> {
  const c = corpoConhecido(corpo, 'servico')
  if (!c.ok) return c
  const apelido = apelidoDoCorpo(c.valor)
  if (!apelido.ok) return apelido
  const data = dataDoCorpo(c.valor.data, hoje, diasParaTras)
  if (!data.ok) return data
  const km = kmDoCorpo(c.valor.km)
  if (!km.ok) return km

  const bruto = c.valor.itens
  if (!Array.isArray(bruto) || bruto.length < 1 || bruto.length > MAX_ITENS_DO_PEDIDO_DE_SERVICO) return { ok: false, erro: ERRO_ITENS_DO_PEDIDO }
  const itens: string[] = []
  const vistos = new Set<string>()
  for (const item of bruto) {
    if (typeof item !== 'string') return { ok: false, erro: ERRO_ITENS_DO_PEDIDO }
    const n = validarNomeItem(semInvisiveis(item))
    if (!n.ok) return n
    const chave = normalizarTexto(n.valor)
    if (vistos.has(chave)) continue // item repetido conta uma vez só
    vistos.add(chave)
    itens.push(n.valor)
  }

  const valor = valorOpcionalDoCorpo(c.valor.valor)
  if (!valor.ok) return valor
  return { ok: true, valor: { apelido: apelido.valor, data: data.valor, km: km.valor, itens, valor: valor.valor } }
}

export type ItemDoPlano = { id: string; nome: string }

// Separa os itens do pedido: os que têm o nome de um item do plano do veículo (sem olhar maiúsculas e acentos) atualizam o status dele;
// UM item que não bate vira o serviço avulso ("outro serviço"). Mais de um fora da lista é recusado (o serviço do app aceita um avulso só).
export function resolverItensDoServico(itens: readonly string[], planos: readonly ItemDoPlano[]): Resultado<{ planoIds: string[]; avulso: string | null }> {
  const porNome = new Map(planos.map((p) => [normalizarTexto(p.nome), p.id]))
  const planoIds: string[] = []
  const foraDaLista: string[] = []
  for (const item of itens) {
    const id = porNome.get(normalizarTexto(item))
    if (id === undefined) foraDaLista.push(item)
    else if (!planoIds.includes(id)) planoIds.push(id)
  }
  if (foraDaLista.length > 1) return { ok: false, erro: ERRO_ITEM_FORA_DA_LISTA }
  return { ok: true, valor: { planoIds, avulso: foraDaLista[0] ?? null } }
}

// ---------- Vencimento pago (renovar) ----------

export type TipoDoPedidoDeVencimento = Exclude<TipoVencimento, 'cnh'>
export type PedidoDeVencimento = { apelido: string; tipo: TipoDoPedidoDeVencimento; nome: string | null; novaData: string; valor: number | null }

export function validarFormaDoPedidoDeVencimento(corpo: unknown): Resultado<PedidoDeVencimento> {
  const c = corpoConhecido(corpo, 'vencimento')
  if (!c.ok) return c
  const apelido = apelidoDoCorpo(c.valor)
  if (!apelido.ok) return apelido

  const tipo = c.valor.tipo
  if (!ehTipoDoVeiculo(tipo)) return { ok: false, erro: ERRO_TIPO_DO_VENCIMENTO }
  let nome: string | null = null
  if (tipo === 'outro') {
    const n = validarNomeVencimento(semInvisiveis(c.valor.nome))
    if (!n.ok) return n
    nome = n.valor
  } else if (!vazio(c.valor.nome)) {
    return { ok: false, erro: ERRO_NOME_SO_NO_OUTRO }
  }

  if (typeof c.valor.novaData !== 'string' || !dataReal(c.valor.novaData)) return { ok: false, erro: ERRO_NOVA_DATA }
  const novaData = validarDataVencimento(c.valor.novaData)
  if (!novaData.ok) return { ok: false, erro: ERRO_NOVA_DATA }

  const valor = valorOpcionalDoCorpo(c.valor.valor)
  if (!valor.ok) return valor
  return { ok: true, valor: { apelido: apelido.valor, tipo, nome, novaData: novaData.valor, valor: valor.valor } }
}

export type VencimentoDoVeiculo = { id: string; tipo: TipoVencimento; nome: string | null; venceEm: string; contaAberta: boolean }

// Acha o vencimento do veículo que o pedido quer renovar e confere as regras do app: a nova data é depois da atual, e não pode haver conta a pagar
// aberta ligada (senão o mesmo pagamento entraria duas vezes nos Custos). `contaAberta` = tem conta ligada e ela ainda não foi paga.
export function resolverVencimentoDoPedido(p: Pick<PedidoDeVencimento, 'tipo' | 'nome' | 'novaData'>, vencimentos: readonly VencimentoDoVeiculo[]): Resultado<VencimentoDoVeiculo> {
  const alvo = p.tipo === 'outro' && p.nome ? normalizarTexto(p.nome) : null
  const v = vencimentos.find((x) => x.tipo === p.tipo && (alvo === null || normalizarTexto(x.nome ?? '') === alvo))
  if (!v) return { ok: false, erro: 'Esse veículo não tem esse vencimento cadastrado. Cadastre no Levia primeiro.' }
  if (v.contaAberta) return { ok: false, erro: ERRO_CONTA_ABERTA }
  if (p.novaData <= v.venceEm) return { ok: false, erro: `A nova data tem de ser depois da atual (${dataBR(v.venceEm)}).` }
  return { ok: true, valor: v }
}

// ---------- O que o banco guardou (conferido de novo ao confirmar) ----------

// O pedido vale 24 h, então a data pode ter ficado 1 dia mais velha desde que foi proposto: ao confirmar, a janela é de 8 dias, não de 7.
export const DIAS_PARA_TRAS_AO_CONFIRMAR = DIAS_PARA_TRAS_DO_REGISTRO + 1

const semNulos = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined))
const semData = (): { ok: false; erro: string } => ({ ok: false, erro: ERRO_DATA_DO_REGISTRO })

// Km: a leitura vale pelo dia em que foi proposta (guardado em `dia`), conferido na mesma janela.
export function pedidoDeKmGuardado(p: { apelido: string | null; km: number | null; dia: string | null }, hoje: string): Resultado<PedidoDeKm> {
  const v = validarFormaDoPedidoDeKm(semNulos({ apelido: p.apelido, km: p.km }), hoje)
  if (!v.ok) return v
  if (typeof p.dia !== 'string') return semData()
  const d = dataDoCorpo(p.dia, hoje, DIAS_PARA_TRAS_AO_CONFIRMAR)
  return d.ok ? { ok: true, valor: { ...v.valor, data: d.valor } } : d
}

export function pedidoDeAbastecimentoGuardado(
  p: { apelido: string | null; dia: string | null; quantidade: number | null; km: number | null; tanqueCheio: boolean | null; valor: number | null },
  hoje: string,
  unidade: 'L' | 'kWh' = 'L',
): Resultado<PedidoDeAbastecimento> {
  if (typeof p.dia !== 'string') return semData()
  return validarFormaDoPedidoDeAbastecimento(semNulos({ apelido: p.apelido, data: p.dia, quantidade: p.quantidade, km: p.km, tanqueCheio: p.tanqueCheio, valor: p.valor }), hoje, { unidade, diasParaTras: DIAS_PARA_TRAS_AO_CONFIRMAR })
}

export function pedidoDeServicoGuardado(p: { apelido: string | null; dia: string | null; km: number | null; itens: readonly string[] | null; valor: number | null }, hoje: string): Resultado<PedidoDeServico> {
  if (typeof p.dia !== 'string') return semData()
  return validarFormaDoPedidoDeServico(semNulos({ apelido: p.apelido, data: p.dia, km: p.km, itens: p.itens === null ? null : [...p.itens], valor: p.valor }), hoje, DIAS_PARA_TRAS_AO_CONFIRMAR)
}

// Vencimento: `titulo` guarda o nome do tipo "outro" e `dia` guarda a NOVA data.
export function pedidoDeVencimentoGuardado(p: { apelido: string | null; tipoVencimento: string | null; titulo: string | null; dia: string | null; valor: number | null }): Resultado<PedidoDeVencimento> {
  return validarFormaDoPedidoDeVencimento(semNulos({ apelido: p.apelido, tipo: p.tipoVencimento, nome: p.titulo, novaData: p.dia, valor: p.valor }))
}

// ---------- Gasto que acompanha o pedido ----------

// Tipo do gasto em dinheiro criado ao confirmar (só existe se o pedido trouxe valor).
export function tipoDoGastoDoPedido(acao: AcaoDeVeiculo, tipoDoVencimento?: TipoDoPedidoDeVencimento): TipoGasto | null {
  if (acao === 'abastecimento') return 'combustivel'
  if (acao === 'servico') return 'manutencao'
  if (acao === 'vencimento' && tipoDoVencimento) return tipoDoGasto(tipoDoVencimento)
  return null
}
