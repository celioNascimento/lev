import { ehEmProcessamento } from './categorias'
import { classificar } from './classificar'
import { detectarParcela } from './cartao'
import { mesDoCaixa, type ConfigFatura } from './fatura'
import { deslocarMes } from './periodo'
import { projetosDoMes, type GastoMarcado, type ProjetoDoMes, type ProjetoPlanejado } from './previsao-projetos'
import { resumoDoMes } from './resumo-mes'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Previsão de meses futuros. Funções puras, sem banco nem rede.
//
// Gasto previsto = compras do cartão que já foram feitas para aquela fatura + parcelas que ainda vão chegar
// (valor certo) + o que falta da média, por categoria, do que NÃO é parcela nos últimos meses fechados.
// Parcelas ficam fora da média e o que já foi comprado é descontado dela, para não contar em dobro.
//
// Projetos: o previsto de cada item no mês, menos o que já foi comprado e marcado naquele item (por item, nunca negativo), entra como
// uma linha à parte. Compra marcada sai da média (`foraDaMedia`) e a parcela de compra marcada conta como gasto marcado do mês dela,
// para o mesmo dinheiro não aparecer na média, na fatura e no projeto ao mesmo tempo.
//
// Com `caixa` (fechamento e vencimento do cartão), o mês de uma compra no cartão é o da FATURA (mês do vencimento),
// o mesmo critério da aba Mês e da aba Cartão. Sem `caixa`, vale o mês do calendário.

export const MESES_A_FRENTE = 12
export const MESES_NA_MEDIA = 3

export type ParcelaPrevista = {
  descricao: string // sem o "3/5" do fim
  grupo: string
  valor: number
  atual: number // número da parcela que chega neste mês
  total: number
  projeto?: TransacaoBruta['projeto'] // a compra foi marcada como de um projeto (e item)
}

export type LinhaPrevisao = {
  grupo: string
  parcelas: number
  reais: number // compras do cartão já feitas para esta fatura
  media: number // o que falta da média (conta + cartão)
  mediaConta: number // parte da média que sai da conta (Pix, débito, boleto)
  mediaCartao: number // parte da média que vai para a fatura do cartão
  total: number
}

export type Previsao = {
  mes: string
  parcelas: ParcelaPrevista[]
  totalParcelas: number
  totalReais: number // compras do cartão já feitas e que pertencem a esta fatura (só com `caixa`)
  totalProjetos: number // o que os projetos ainda devem pedir neste mês (previsto dos itens menos o já marcado)
  projetos: ProjetoDoMes[]
  totalMedia: number
  // O mesmo gasto previsto, separado como na aba Mês: o que sai da conta e o que vai para a fatura do cartão.
  saiDaConta: number
  fatura: number // parcelas + compras já feitas + média do cartão
  gastoPrevisto: number // média na conta + fatura + projetos
  renda: number | null
  sobraPrevista: number | null // renda - gasto previsto; null sem renda cadastrada
  porGrupo: LinhaPrevisao[]
  mesesNaMedia: string[] // meses fechados usados (AAAA-MM); vazio = sem base para a média
}

const centavos = (n: number) => Math.round(n * 100) / 100

export function limiteFuturo(hoje: string): string {
  return deslocarMes(hoje, MESES_A_FRENTE)
}

export function semSufixoParcela(descricao: string): string {
  return descricao.replace(/\s*[*-]?\s*\d{1,2}\/\d{1,2}\s*$/, '').trim()
}

const parcelaDe = (t: TransacaoBruta) => t.parcela ?? detectarParcela(t.descricao)

// Mês em que a movimentação pesa: no cartão, o da fatura (se houver configuração); no resto, o do calendário.
function mesDaMovimentacao(t: TransacaoBruta, regras: RegraUsuario[], caixa?: ConfigFatura): string {
  return caixa && t.contaTipo === 'CREDIT' ? mesDoCaixa(t.data, caixa, t.faturaMes) : classificar(t, regras).mes
}

// Compra parcelada = compra no cartão com parcela. Estorno não entra.
function ehParcela(t: TransacaoBruta, regras: RegraUsuario[]): boolean {
  if (t.contaTipo !== 'CREDIT' || !parcelaDe(t)) return false
  return classificar(t, regras).natureza === 'gasto'
}

type ParcelaVista = { chave: string; mes: string; dia: string; atual: number; total: number; valor: number; descricao: string; grupo: string; projeto?: TransacaoBruta['projeto'] }

// Uma compra parcelada aparece uma vez por mês ("2/5", "3/5"...). Fica só a parcela mais
// recente de cada compra e projeta as que faltam a partir dela.
function ultimasParcelas(transacoes: TransacaoBruta[], regras: RegraUsuario[], caixa?: ConfigFatura): ParcelaVista[] {
  const porCompra = new Map<string, ParcelaVista>()
  for (const t of transacoes) {
    const p = parcelaDe(t)
    if (!p || !ehParcela(t, regras)) continue
    const c = classificar(t, regras)
    const descricao = semSufixoParcela(t.descricao)
    const valor = centavos(-c.fluxo)
    // Cada parte de uma compra parcelada dividida em categorias projeta as parcelas que faltam na sua própria categoria.
    const chave = `${descricao.toLowerCase()}|${p.total}|${Math.round(valor)}|${t.parte?.ordem ?? 0}`
    const vista: ParcelaVista = { chave, mes: mesDaMovimentacao(t, regras, caixa), dia: t.data, atual: p.atual, total: p.total, valor, descricao, grupo: c.grupo, projeto: t.projeto }
    const atual = porCompra.get(chave)
    if (!atual || vista.atual > atual.atual || (vista.atual === atual.atual && vista.dia > atual.dia)) porCompra.set(chave, vista)
  }
  return [...porCompra.values()]
}

export function parcelasDoMes(transacoes: TransacaoBruta[], mes: string, hoje: string, regras: RegraUsuario[] = [], caixa?: ConfigFatura): ParcelaPrevista[] {
  if (mes <= hoje) return []
  const lista: ParcelaPrevista[] = []
  for (const v of ultimasParcelas(transacoes, regras, caixa)) {
    for (let k = 1; v.atual + k <= v.total; k++) {
      const mesDaParcela = deslocarMes(v.mes, k)
      if (mesDaParcela === mes) lista.push({ descricao: v.descricao, grupo: v.grupo, valor: v.valor, atual: v.atual + k, total: v.total, projeto: v.projeto })
    }
  }
  return lista.sort((a, b) => b.valor - a.valor)
}

// Meses fechados (antes do atual) que têm dados. O primeiro mês com dados pode ser parcial
// (a leitura começa no meio do mês), então só entra se houver outro mês depois dele.
export function mesesDaMedia(transacoes: TransacaoBruta[], hoje: string, regras: RegraUsuario[] = [], caixa?: ConfigFatura): string[] {
  const comDados = new Set<string>()
  for (const t of transacoes) comDados.add(mesDaMovimentacao(t, regras, caixa))
  const ordenados = [...comDados].sort()
  const primeiro = ordenados[0]
  const candidatos: string[] = []
  for (let k = 1; k <= MESES_NA_MEDIA; k++) {
    const m = deslocarMes(hoje, -k)
    if (comDados.has(m) && m !== primeiro) candidatos.push(m)
  }
  return candidatos.sort()
}

type ComprasFeitas = { total: Map<string, number>; semParcela: Map<string, number> }

// Compras do cartão que já foram feitas e pertencem à fatura de `mes` (por categoria). Só existe com `caixa`:
// sem as datas do cartão não há como saber a que fatura uma compra pertence.
function comprasJaFeitas(transacoes: TransacaoBruta[], mes: string, regras: RegraUsuario[], caixa?: ConfigFatura): ComprasFeitas {
  const total = new Map<string, number>()
  const semParcela = new Map<string, number>()
  if (!caixa) return { total, semParcela }
  for (const t of transacoes) {
    if (t.contaTipo !== 'CREDIT') continue
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    if (mesDoCaixa(t.data, caixa, t.faturaMes) !== mes) continue
    total.set(c.grupo, (total.get(c.grupo) ?? 0) - c.fluxo)
    // Compra fora da média (tag ou projeto) já está em `total`, mas não faz parte da média: não pode descontar dela.
    if (!ehParcela(t, regras) && !t.foraDaMedia) semParcela.set(c.grupo, (semParcela.get(c.grupo) ?? 0) - c.fluxo)
  }
  return { total, semParcela }
}

// Gasto marcado como de um projeto que pesa em `mes`: compras já feitas (no mês do caixa) e parcelas projetadas de compras marcadas.
function gastosMarcadosDoMes(transacoes: TransacaoBruta[], parcelas: ParcelaPrevista[], mes: string, regras: RegraUsuario[], caixa?: ConfigFatura): GastoMarcado[] {
  const lista: GastoMarcado[] = []
  for (const t of transacoes) {
    if (!t.projeto) continue
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    if (mesDaMovimentacao(t, regras, caixa) !== mes) continue
    lista.push({ projetoId: t.projeto.projetoId, itemId: t.projeto.itemId, valor: centavos(-c.fluxo) })
  }
  for (const p of parcelas) if (p.projeto) lista.push({ projetoId: p.projeto.projetoId, itemId: p.projeto.itemId, valor: p.valor })
  return lista
}

export function montarPrevisao(
  transacoes: TransacaoBruta[],
  mes: string,
  hoje: string,
  regras: RegraUsuario[] = [],
  renda: number | null = null,
  caixa?: ConfigFatura,
  planejados: ProjetoPlanejado[] = [],
): Previsao {
  const parcelas = parcelasDoMes(transacoes, mes, hoje, regras, caixa)
  const meses = mesesDaMedia(transacoes, hoje, regras, caixa)
  const feitas = comprasJaFeitas(transacoes, mes, regras, caixa)

  // Média por categoria do que não é parcela, dividida pelo número de meses usados (mês sem gasto conta zero).
  // Conta e cartão são calculados à parte: o que sai da conta é o mês do calendário, o cartão é o mês da fatura.
  const semParcelas = transacoes.filter((t) => !ehParcela(t, regras) && !t.foraDaMedia)
  const doCartao = semParcelas.filter((t) => t.contaTipo === 'CREDIT')
  const daConta = semParcelas.filter((t) => t.contaTipo !== 'CREDIT')
  const somar = (lista: TransacaoBruta[]) => {
    const soma = new Map<string, number>()
    // "Em processamento" não entra na média: é algo que a pessoa não vê e que volta à categoria quando for mostrado (parcelas e o já comprado seguem valendo).
    for (const m of meses) for (const g of resumoDoMes(lista, m, regras, caixa).porGrupo) if (!ehEmProcessamento(g.grupo)) soma.set(g.grupo, (soma.get(g.grupo) ?? 0) + g.total)
    return soma
  }
  const mediaConta = new Map<string, number>()
  const mediaCartao = new Map<string, number>()
  if (meses.length > 0) {
    for (const [g, soma] of somar(daConta)) {
      const media = centavos(Math.max(0, soma / meses.length))
      if (media >= 1) mediaConta.set(g, media)
    }
    // O que falta da média do cartão: a média menos o que já foi comprado (fora parcelas) para esta fatura. Nunca negativo.
    for (const [g, soma] of somar(doCartao)) {
      const media = centavos(Math.max(0, soma / meses.length - (feitas.semParcela.get(g) ?? 0)))
      if (media >= 1) mediaCartao.set(g, media)
    }
  }

  const parcelasPorGrupo = new Map<string, number>()
  for (const p of parcelas) parcelasPorGrupo.set(p.grupo, (parcelasPorGrupo.get(p.grupo) ?? 0) + p.valor)

  const grupos = new Set([...mediaConta.keys(), ...mediaCartao.keys(), ...parcelasPorGrupo.keys(), ...feitas.total.keys()])
  const porGrupo = [...grupos]
    .map((grupo) => {
      const p = centavos(parcelasPorGrupo.get(grupo) ?? 0)
      const reais = centavos(feitas.total.get(grupo) ?? 0)
      const mc = mediaConta.get(grupo) ?? 0
      const mk = mediaCartao.get(grupo) ?? 0
      return { grupo, parcelas: p, reais, media: centavos(mc + mk), mediaConta: mc, mediaCartao: mk, total: centavos(p + reais + mc + mk) }
    })
    .sort((a, b) => b.total - a.total)

  const totalParcelas = centavos(parcelas.reduce((s, p) => s + p.valor, 0))
  const totalReais = centavos([...feitas.total.values()].reduce((s, v) => s + v, 0))
  const totalMediaConta = centavos([...mediaConta.values()].reduce((s, v) => s + v, 0))
  const totalMediaCartao = centavos([...mediaCartao.values()].reduce((s, v) => s + v, 0))
  const totalMedia = centavos(totalMediaConta + totalMediaCartao)
  const fatura = centavos(totalParcelas + totalReais + totalMediaCartao)
  const doProjeto = projetosDoMes(planejados, gastosMarcadosDoMes(transacoes, parcelas, mes, regras, caixa), mes)
  const gastoPrevisto = centavos(totalMediaConta + fatura + doProjeto.total)
  return {
    mes,
    parcelas,
    totalParcelas,
    totalReais,
    totalProjetos: doProjeto.total,
    projetos: doProjeto.porProjeto,
    totalMedia,
    saiDaConta: totalMediaConta,
    fatura,
    gastoPrevisto,
    renda,
    sobraPrevista: renda === null ? null : centavos(renda - gastoPrevisto),
    porGrupo,
    mesesNaMedia: meses,
  }
}
