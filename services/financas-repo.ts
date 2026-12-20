import { estaForaDaMedia, type Tag } from '@/lib/financas/tags'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Investimento } from '@/lib/financas/investimentos'
import { CATEGORIA_TRANSFERENCIA_PROPRIA, GRUPO_OUTROS } from '@/lib/financas/categorias'
import { diaLocal, fluxoNormalizado } from '@/lib/financas/classificar'
import type { ConexaoBruta } from '@/lib/financas/conexoes'
import { comFechamentos, mesDoCaixa, type ConfigFatura } from '@/lib/financas/fatura'
import { parearEntreEspacos } from '@/lib/financas/entre-espacos'
import { internaDe } from '@/lib/financas/interna'
import { saldoManual, type TipoLancamento } from '@/lib/financas/manual'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { chaveParcela } from '@/lib/projetos/gastos'
import { comEstimativas } from './cotacoes'
import { expandirPartes, resolverDivisao } from '@/lib/financas/divisao'
import { entradasEspelhoDeSalario } from '@/lib/financas/salario-espelhado'
import { listarDivisoes } from './divisoes-repo'
import { listarMarcasVeiculo } from './veiculo-gastos-repo'
import { listarMarcasProjeto } from './projeto-gastos-repo'
import { listarOcultacoesAtivas, listarReservadas } from './ocultacoes-repo'
import { transacaoReservada } from '@/lib/financas/reservada'

// Leitura dos dados bancários para as telas. Usa o cliente do USUÁRIO (com RLS): quem não
// é da casa, ou não passou pelo segundo fator, não recebe nada.

export type Cartao = {
  id?: string
  nome: string
  // Nome que veio do banco, antes do apelido que a pessoa escolheu.
  nomeOriginal?: string
  faturaAtual: number
  limite: number | null
  limiteDisponivel: number | null
  // Datas da fatura quando o Pluggy informa (AAAA-MM-DD); hoje costumam vir vazias.
  fechamento: string | null
  vencimento: string | null
}

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

type LinhaTransacao = {
  casa_id?: string
  oculta_id?: string | null
  conta_id: string
  id: string
  descricao: string
  valor: number | string
  tipo: 'DEBIT' | 'CREDIT'
  data: string
  categoria: string | null
  parcela_atual: number | null
  parcela_total: number | null
  fatura_mes_previsto: string | null
  moeda?: string | null
  manual?: boolean | null
  contas_bancarias: { tipo: 'BANK' | 'CREDIT' } | { tipo: 'BANK' | 'CREDIT' }[] | null
}

// Observações escritas pela pessoa: { idDaCompra: "texto" }.
// Enquanto a migration das tags não foi aplicada, a tabela não existe: as telas seguem sem tags em vez de quebrar.
const TABELA_AUSENTE = new Set(['42P01', 'PGRST205'])

export async function listarTags(db: SupabaseClient): Promise<Tag[]> {
  const { data, error } = await db.from('tags').select('id, nome, fora_da_media, inicio, fim').order('criada_em', { ascending: false })
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler as tags', error)
  }
  return (data ?? []).map((t) => ({ id: String(t.id), nome: String(t.nome), foraDaMedia: Boolean(t.fora_da_media), inicio: t.inicio ? String(t.inicio) : null, fim: t.fim ? String(t.fim) : null }))
}

// transacao_id -> ids das tags dela.
async function listarTagsDasTransacoes(db: SupabaseClient): Promise<Record<string, string[]>> {
  const { data, error } = await db.from('tag_transacao').select('transacao_id, tag_id').limit(20000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return {}
    falha('ler as marcas das tags', error)
  }
  const mapa: Record<string, string[]> = {}
  for (const r of data ?? []) (mapa[String(r.transacao_id)] ??= []).push(String(r.tag_id))
  return mapa
}

export async function listarNotas(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('notas_transacao').select('transacao_id, nota').limit(10000)
  if (error) falha('ler as observações', error)
  return Object.fromEntries((data ?? []).map((n) => [String(n.transacao_id), String(n.nota)]))
}

// Lançamentos que outra pessoa da casa escondeu de quem lê (presente oculto). A função do banco não passa pelo filtro de espaço
// (Meu/Família/Tudo), então só valem os de contas que a consulta de contas, já filtrada pelo espaço, devolve.
async function lerReservadas(db: SupabaseClient, desdeISO: string, contaId?: string): Promise<TransacaoBruta[]> {
  const linhas = await listarReservadas(db, desdeISO)
  const doExtrato = contaId ? linhas.filter((l) => l.conta_id === contaId) : linhas
  if (doExtrato.length === 0) return []
  const { data, error } = await db.from('contas_bancarias').select('id, tipo').in('id', [...new Set(doExtrato.map((l) => l.conta_id))])
  if (error) falha('ler as contas dos lançamentos reservados', error)
  const tipos = new Map((data ?? []).map((c) => [String(c.id), c.tipo === 'CREDIT' ? ('CREDIT' as const) : ('BANK' as const)]))
  return doExtrato.flatMap((l) => {
    const tipo = tipos.get(l.conta_id)
    return tipo ? [transacaoReservada(l, tipo)] : []
  })
}

// `contaId` limita a uma conta (extrato); sem ele vêm as de todas as contas.
// Lançamento que a pessoa dividiu em várias categorias vem trocado pelas suas partes (cada parte é uma mini-movimentação com o valor
// dela; a soma é o total). `inteiras: true` devolve o lançamento inteiro, com `divisao` preenchida (extrato e conferência).
export async function listarTransacoes(db: SupabaseClient, desdeISO: string, contaId?: string, opcoes: { inteiras?: boolean } = {}): Promise<TransacaoBruta[]> {
  let consulta = db
    .from('transacoes_bancarias')
    .select('id, casa_id, conta_id, descricao, valor, tipo, data, categoria, parcela_atual, parcela_total, fatura_mes_previsto, manual, moeda, oculta_id, contas_bancarias(tipo)')
    .gte('data', desdeISO)
    .order('data', { ascending: false })
    .limit(5000)
  if (contaId) consulta = consulta.eq('conta_id', contaId)
  // As consultas auxiliares não dependem da principal: saem juntas, em vez de uma esperar a outra (cada ida ao banco custa tempo).
  const [{ data, error }, notas, internas, ajustes, comprasFatura, configsBase, faturasDigitadas, tags, tagsDasTransacoes, marcasProjeto, divisoes, ocultacoes, marcasVeiculo] = await Promise.all([consulta, listarNotas(db), listarTransferenciasInternas(db), listarAjustesCaixa(db), listarComprasFatura(db), listarConfigCartoes(db), listarFaturasMes(db), listarTags(db), listarTagsDasTransacoes(db), listarMarcasProjeto(db), listarDivisoes(db), listarOcultacoesAtivas(db), listarMarcasVeiculo(db)])
  if (error) falha('ler as movimentações', error)
  const reservadas = await lerReservadas(db, desdeISO, contaId)
  // O fechamento digitado de cada fatura vale mais que o dia configurado do cartão.
  const configsCartao = Object.fromEntries(Object.entries(configsBase).map(([id, c]) => [id, comFechamentos(c, faturasDigitadas.filter((f) => f.contaId === id))]))
  const linhas = (data ?? []) as unknown as LinhaTransacao[]
  // Em "Tudo" (dados de mais de um espaço), dinheiro passado de um espaço para o outro não conta como gasto nem como entrada.
  // Em Meu ou Família isolados só há um espaço nos dados, e nada é pareado.
  const entreEspacos = parearEntreEspacos(
    linhas.flatMap((l) => {
      const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
      if (!conta || !l.casa_id) return []
      const manual = Boolean(l.manual)
      return [{ id: l.id, casaId: l.casa_id, valor: Number(l.valor), data: l.data, descricao: l.descricao, contaTipo: conta.tipo, manual, interna: Boolean(internaDe({ id: l.id, descricao: l.descricao, contaTipo: conta.tipo, manual }, internas.marcas, internas.trechos)) }]
    }),
  )
  // Salário que entra no banco do salário e chega ao outro como transferência da mesma pessoa: só o primeiro é renda.
  const espelhosDeSalario = entradasEspelhoDeSalario(
    linhas.flatMap((l) => {
      const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
      return conta ? [{ id: l.id, contaId: String(l.conta_id), contaTipo: conta.tipo, valor: Number(l.valor), data: l.data, categoria: l.categoria, manual: Boolean(l.manual) }] : []
    }),
  )
  const lidas = linhas.flatMap((l) => {
    const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
    if (!conta) return []
    const manual = Boolean(l.manual)
    const espelhoSalario = espelhosDeSalario.has(l.id)
    const interna = internaDe({ id: l.id, descricao: l.descricao, contaTipo: conta.tipo, manual }, internas.marcas, internas.trechos) ?? (entreEspacos.has(l.id) ? ('marca' as const) : null)
    // Marcada como dinheiro da casa: passa a valer como "entre contas suas" em todas as telas (o dado no banco não muda).
    const categoria = interna || espelhoSalario ? CATEGORIA_TRANSFERENCIA_PROPRIA : l.categoria
    const chave = chaveParcela({ descricao: l.descricao, parcela: l.parcela_atual && l.parcela_total ? { atual: l.parcela_atual, total: l.parcela_total } : null, contaId: String(l.conta_id) })
    // Compra de um projeto é gasto único e planejado: não entra na média do dia a dia (o gasto continua nos totais do mês).
    const projeto = marcasProjeto.porTransacao[l.id] ?? (chave ? marcasProjeto.porChave[chave] : undefined)
    // Compra de veículo entra na média por padrão (é gasto do dia a dia); só sai se a pessoa marcou "fora da média" (ex.: seguro anual).
    const veiculo = marcasVeiculo.porTransacao[l.id] ?? (chave ? marcasVeiculo.porChave[chave] : undefined)
    // A divisão própria do lançamento vence a da compra parcelada. Compra em moeda estrangeira não se divide (o valor ainda é estimado).
    const salva = divisoes.porTransacao[l.id] ?? (chave ? divisoes.porChave[chave] : undefined)
    const divisao = salva && !espelhoSalario && (!l.moeda || l.moeda === 'BRL') ? (resolverDivisao(Number(l.valor), salva) ?? undefined) : undefined
    return [{ id: l.id, descricao: l.descricao, valor: Number(l.valor), tipo: l.tipo, data: l.data, categoria, contaTipo: conta.tipo, parcela: l.parcela_atual && l.parcela_total ? { atual: l.parcela_atual, total: l.parcela_total } : null, faturaMes: comprasFatura[l.id] ?? l.fatura_mes_previsto ?? mesDoCartao(l, conta.tipo, configsCartao), faturaAjustada: Boolean(comprasFatura[l.id]), nota: notas[l.id] ?? null, manual, interna, renda: ajustes.renda.has(l.id), espelhoSalario: espelhoSalario || undefined, mesFatura: ajustes.mesFatura[l.id] ?? null, mesCompetencia: manual ? undefined : ajustes.mesGasto[l.id], contaId: String(l.conta_id), cartaoPago: ajustes.cartaoPago[l.id] ?? null, moeda: l.moeda && l.moeda !== 'BRL' ? l.moeda : undefined, tags: tagsDasTransacoes[l.id], foraDaMedia: estaForaDaMedia(tagsDasTransacoes[l.id] ?? [], tags) || Boolean(projeto) || Boolean(veiculo?.foraDaMedia), projeto, veiculo, divisao, ocultaAte: l.oculta_id ? ocultacoes[String(l.oculta_id)] : undefined }]
  })
  // Compra em dólar que o banco ainda não converteu entra com o valor estimado pela cotação do dia (marcada como estimativa).
  const todas = await comEstimativas([...lidas, ...reservadas])
  return opcoes.inteiras ? todas : expandirPartes(todas)
}

// Fechamento e vencimento próprios de cada cartão ({ idDoCartao: config }); quem não está aqui usa a configuração da casa.
export async function listarConfigCartoes(db: SupabaseClient): Promise<Record<string, ConfigFatura>> {
  const { data, error } = await db.from('config_cartao_conta').select('conta_id, dia_fechamento, dia_vencimento').limit(200)
  if (error) falha('ler as datas de cada cartão', error)
  return Object.fromEntries((data ?? []).map((l) => [String(l.conta_id), { fechamento: l.dia_fechamento === null ? null : Number(l.dia_fechamento), vencimento: Number(l.dia_vencimento) }]))
}

// Mês da fatura de uma compra no cartão que tem datas próprias. Sem datas próprias: null (vale a regra da casa).
function mesDoCartao(l: { conta_id: unknown; data: string }, tipo: string, configs: Record<string, ConfigFatura>): string | null {
  const config = tipo === 'CREDIT' ? configs[String(l.conta_id)] : undefined
  return config ? mesDoCaixa(l.data, config) : null
}

// Fatura (mês do vencimento) em que a pessoa colocou cada compra, quando a regra automática errou.
export async function listarComprasFatura(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('compras_fatura').select('transacao_id, mes').limit(5000)
  if (error) falha('ler as compras ajustadas', error)
  return Object.fromEntries((data ?? []).map((l) => [String(l.transacao_id), String(l.mes)]))
}

export type FaturaMes = { contaId: string; mes: string; total: number; fechamento: string | null; vencimento: string | null }

// Totais digitados do app do cartão, um por mês de vencimento.
export async function listarFaturasMes(db: SupabaseClient): Promise<FaturaMes[]> {
  const { data, error } = await db.from('faturas_mes').select('conta_id, mes, total_app, fechamento, vencimento').limit(500)
  if (error) falha('ler as faturas digitadas', error)
  return (data ?? []).map((l) => ({ contaId: String(l.conta_id), mes: String(l.mes), total: Number(l.total_app), fechamento: l.fechamento ? String(l.fechamento) : null, vencimento: l.vencimento ? String(l.vencimento) : null }))
}

// Faturas que a pessoa marcou como pagas à mão: { cartão, mês do vencimento, dia do pagamento }.
// Se a tabela ainda não existe (migration não aplicada), é como se não houvesse marcas.
export type FaturaPaga = { contaId: string; mes: string; pagoEm: string }
export async function listarFaturasPagas(db: SupabaseClient): Promise<FaturaPaga[]> {
  const { data, error } = await db.from('faturas_pagas').select('conta_id, mes, pago_em').limit(500)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return []
    falha('ler as faturas pagas', error)
  }
  return (data ?? []).map((l) => ({ contaId: String(l.conta_id), mes: String(l.mes), pagoEm: String(l.pago_em) }))
}

// Escolhas da pessoa sobre o caixa: entradas marcadas como renda e o mês de cada pagamento de fatura.
export async function listarAjustesCaixa(db: SupabaseClient): Promise<{ renda: Set<string>; mesFatura: Record<string, string>; cartaoPago: Record<string, string>; mesGasto: Record<string, string> }> {
  const { data, error } = await db.from('ajustes_caixa').select('transacao_id, tipo, mes, conta_id').limit(5000)
  if (error) falha('ler as escolhas do caixa', error)
  const linhas = data ?? []
  return {
    renda: new Set(linhas.filter((l) => l.tipo === 'renda').map((l) => String(l.transacao_id))),
    mesFatura: Object.fromEntries(linhas.filter((l) => l.tipo === 'mes_fatura' && l.mes).map((l) => [String(l.transacao_id), String(l.mes)])),
    cartaoPago: Object.fromEntries(linhas.filter((l) => l.tipo === 'mes_fatura' && l.conta_id).map((l) => [String(l.transacao_id), String(l.conta_id)])),
    // "Esse gasto é de outro mês": { idDoLançamento: AAAA-MM }.
    mesGasto: Object.fromEntries(linhas.filter((l) => l.tipo === 'mes_gasto' && l.mes).map((l) => [String(l.transacao_id), String(l.mes)])),
  }
}

// Dinheiro que não saiu da casa: movimentações marcadas uma a uma e nomes de pessoas da casa (texto normalizado).
export async function listarTransferenciasInternas(db: SupabaseClient): Promise<{ marcas: Set<string>; trechos: string[] }> {
  const { data, error } = await db.from('transferencias_internas').select('transacao_id, trecho').limit(5000)
  if (error) falha('ler as transferências internas', error)
  const linhas = data ?? []
  return {
    marcas: new Set(linhas.flatMap((l) => (l.transacao_id ? [String(l.transacao_id)] : []))),
    trechos: linhas.flatMap((l) => (l.trecho ? [String(l.trecho)] : [])),
  }
}

// Apelidos que a pessoa deu aos bancos: { "nome original": "Nubank" }.
export async function listarApelidos(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('apelidos_banco').select('nome_original, apelido')
  if (error) falha('ler os nomes dos bancos', error)
  return Object.fromEntries((data ?? []).map((a) => [String(a.nome_original), String(a.apelido)]))
}

export async function listarCartoes(db: SupabaseClient): Promise<Cartao[]> {
  const { data, error } = await db
    .from('contas_bancarias')
    .select('id, nome, saldo, limite_credito, limite_disponivel, fechamento_fatura, vencimento_fatura')
    .eq('tipo', 'CREDIT')
  if (error) falha('ler os cartões', error)
  const apelidos = await listarApelidos(db)
  return (data ?? []).map((c) => ({
    id: String(c.id),
    nome: apelidos[String(c.nome)] ?? String(c.nome),
    nomeOriginal: String(c.nome),
    faturaAtual: Number(c.saldo),
    limite: c.limite_credito === null ? null : Number(c.limite_credito),
    limiteDisponivel: c.limite_disponivel === null ? null : Number(c.limite_disponivel),
    fechamento: c.fechamento_fatura ? String(c.fechamento_fatura) : null,
    vencimento: c.vencimento_fatura ? String(c.vencimento_fatura) : null,
  }))
}

export type ContaCorrente = {
  id: string
  nome: string
  nomeOriginal?: string
  finalNumero: string | null
  saldo: number
  atualizadaEm: string
  // Conta criada à mão (ex.: dinheiro). O saldo dela é calculado; não vem do banco.
  manual?: boolean
}

// Contas bancárias (não cartão). O saldo é o da última sincronização, que roda 1x por dia.
// Conta manual: saldo inicial + os lançamentos dela.
export async function listarContas(db: SupabaseClient): Promise<ContaCorrente[]> {
  const { data, error } = await db
    .from('contas_bancarias')
    .select('id, nome, final_numero, saldo, atualizada_em, manual')
    .eq('tipo', 'BANK')
    .order('nome')
  if (error) falha('ler as contas', error)
  const manuais = (data ?? []).filter((c) => c.manual).map((c) => String(c.id))
  const somas = new Map<string, number[]>()
  if (manuais.length > 0) {
    const lancs = await db.from('transacoes_bancarias').select('conta_id, valor').in('conta_id', manuais).limit(20000)
    if (lancs.error) falha('ler os lançamentos manuais', lancs.error)
    for (const l of lancs.data ?? []) somas.set(String(l.conta_id), [...(somas.get(String(l.conta_id)) ?? []), Number(l.valor)])
    // O que outra pessoa escondeu de quem lê também mexe no saldo (só valor e conta; só das contas manuais já filtradas pelo espaço).
    const doEspaco = new Set(manuais)
    for (const l of await listarReservadas(db, '1970-01-01T00:00:00Z')) {
      if (doEspaco.has(l.conta_id)) somas.set(l.conta_id, [...(somas.get(l.conta_id) ?? []), Number(l.valor)])
    }
  }
  const apelidos = await listarApelidos(db)
  return (data ?? []).map((c) => ({
    id: String(c.id),
    nome: apelidos[String(c.nome)] ?? String(c.nome),
    nomeOriginal: String(c.nome),
    finalNumero: c.final_numero === null ? null : String(c.final_numero),
    saldo: c.manual ? saldoManual(Number(c.saldo), somas.get(String(c.id)) ?? []) : Number(c.saldo),
    atualizadaEm: String(c.atualizada_em),
    manual: Boolean(c.manual),
  }))
}

export type LancamentoManual = {
  id: string
  contaId: string
  conta: string
  // Conta manual corrente (BANK) ou cartão manual (CREDIT).
  contaTipo: 'BANK' | 'CREDIT'
  descricao: string
  // Sempre positivo; o sentido está em `tipo`.
  valor: number
  tipo: TipoLancamento
  dia: string // AAAA-MM-DD
  grupo: string
  nota: string
}

// O que a pessoa lançou à mão, do mais recente ao mais antigo.
export async function listarLancamentosManuais(db: SupabaseClient): Promise<LancamentoManual[]> {
  const { data, error } = await db
    .from('transacoes_bancarias')
    .select('id, conta_id, descricao, valor, data, contas_bancarias(nome, tipo)')
    .eq('manual', true)
    .order('data', { ascending: false })
    .limit(300)
  if (error) falha('ler os lançamentos manuais', error)
  const [notas, regras] = await Promise.all([listarNotas(db), listarRegrasPorCompra(db)])
  return (data ?? []).flatMap((l) => {
    const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
    if (!conta) return []
    const fluxo = fluxoNormalizado({ valor: Number(l.valor), contaTipo: conta.tipo })
    const id = String(l.id)
    return [{ id, contaId: String(l.conta_id), conta: String(conta.nome), contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', descricao: String(l.descricao), valor: Math.abs(Number(l.valor)), tipo: fluxo < 0 ? 'gasto' : 'entrada', dia: diaLocal(String(l.data)), grupo: regras[id] ?? GRUPO_OUTROS, nota: notas[id] ?? '' } satisfies LancamentoManual]
  })
}

async function listarRegrasPorCompra(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('regras_categoria').select('grupo, transacao_id').not('transacao_id', 'is', null)
  if (error) falha('ler as categorias dos lançamentos', error)
  return Object.fromEntries((data ?? []).map((r) => [String(r.transacao_id), String(r.grupo)]))
}

// Categorias que a pessoa deu às aplicações: { idDoInvestimento: categoria }.
// Se a tabela ainda não existe (migration não aplicada), é como se ninguém tivesse dado categoria.
export async function listarCategoriasInvestimento(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('categoria_investimento').select('investimento_id, categoria').limit(1000)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return {}
    falha('ler as categorias dos investimentos', error)
  }
  return Object.fromEntries((data ?? []).map((l) => [String(l.investimento_id), String(l.categoria)]))
}

export async function listarInvestimentos(db: SupabaseClient): Promise<Investimento[]> {
  const [{ data, error }, categorias, instituicoes] = await Promise.all([
    db.from('investimentos').select('id, nome, tipo, subtipo, saldo, valor_aplicado, emissor, conexao_id'),
    listarCategoriasInvestimento(db),
    instituicaoPorConexao(db),
  ])
  if (error) falha('ler os investimentos', error)
  return (data ?? []).map((i) => ({
    emissor: i.emissor === null ? null : String(i.emissor),
    instituicao: i.conexao_id === null ? null : (instituicoes[String(i.conexao_id)] ?? null),
    categoria: categorias[String(i.id)] ?? null,
    id: String(i.id),
    nome: String(i.nome),
    tipo: String(i.tipo ?? ''),
    subtipo: i.subtipo === null ? null : String(i.subtipo),
    saldo: Number(i.saldo),
    valorAplicado: i.valor_aplicado === null ? null : Number(i.valor_aplicado),
  }))
}

// O nome da instituição de cada conexão: o da conta corrente dela, com o apelido de "Nomes dos bancos" (ex.: XP -> Clear).
async function instituicaoPorConexao(db: SupabaseClient): Promise<Record<string, string>> {
  const [{ data, error }, apelidos] = await Promise.all([db.from('contas_bancarias').select('conexao_id, nome, tipo').order('tipo', { ascending: true }), listarApelidos(db)])
  if (error) falha('ler as instituições', error)
  const mapa: Record<string, string> = {}
  for (const c of data ?? []) {
    const id = c.conexao_id === null ? null : String(c.conexao_id)
    if (id && !(id in mapa) && c.tipo === 'BANK') mapa[id] = apelidos[String(c.nome)] ?? String(c.nome)
  }
  return mapa
}

export type RetratoInvestimento = { dia: string; saldo: number; valorAplicado: number | null }

export async function listarHistoricoInvestimentos(db: SupabaseClient): Promise<RetratoInvestimento[]> {
  const { data, error } = await db
    .from('historico_investimentos')
    .select('dia, saldo, valor_aplicado')
    .order('dia', { ascending: true })
    .limit(20000)
  if (error) falha('ler o histórico dos investimentos', error)
  return (data ?? []).map((r) => ({
    dia: String(r.dia),
    saldo: Number(r.saldo),
    valorAplicado: r.valor_aplicado === null ? null : Number(r.valor_aplicado),
  }))
}

// Bancos conectados (Meu Pluggy) com o estado da última leitura e os nomes das contas lidas. Leitura do usuário (RLS).
export async function listarConexoes(db: SupabaseClient): Promise<ConexaoBruta[]> {
  const conexoes = await db.from('conexoes_bancarias').select('id, pluggy_item_id, apelido, status, ultima_leitura_em, autorizacao_expira_em, leitura_pausada_em').order('criada_em', { ascending: true })
  if (conexoes.error) falha('ler as conexões', conexoes.error)
  const contas = await db.from('contas_bancarias').select('conexao_id, nome').eq('manual', false).order('nome')
  if (contas.error) falha('ler as contas das conexões', contas.error)
  const apelidos = await listarApelidos(db)
  const nomes = new Map<string, string[]>()
  for (const c of contas.data ?? []) {
    const nome = apelidos[String(c.nome)] ?? String(c.nome)
    const lista = nomes.get(String(c.conexao_id)) ?? []
    if (!lista.includes(nome)) nomes.set(String(c.conexao_id), [...lista, nome])
  }
  return (conexoes.data ?? []).map((c) => ({
    id: String(c.id),
    itemId: String(c.pluggy_item_id),
    apelido: String(c.apelido),
    status: c.status === null ? null : String(c.status),
    ultimaLeituraEm: c.ultima_leitura_em === null ? null : String(c.ultima_leitura_em),
    autorizacaoExpiraEm: c.autorizacao_expira_em === null ? null : String(c.autorizacao_expira_em),
    contas: nomes.get(String(c.id)) ?? [],
    pausada: c.leitura_pausada_em !== null && c.leitura_pausada_em !== undefined,
  }))
}
