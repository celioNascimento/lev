import type { SupabaseClient } from '@supabase/supabase-js'
import type { Investimento } from '@/lib/financas/investimentos'
import type { TransacaoBruta } from '@/lib/financas/tipos'

// Leitura dos dados bancários para as telas. Usa o cliente do USUÁRIO (com RLS): quem não
// é da casa, ou não passou pelo segundo fator, não recebe nada.

export type Cartao = {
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
  id: string
  descricao: string
  valor: number | string
  tipo: 'DEBIT' | 'CREDIT'
  data: string
  categoria: string | null
  parcela_atual: number | null
  parcela_total: number | null
  fatura_mes_previsto: string | null
  contas_bancarias: { tipo: 'BANK' | 'CREDIT' } | { tipo: 'BANK' | 'CREDIT' }[] | null
}

// Observações escritas pela pessoa: { idDaCompra: "texto" }.
export async function listarNotas(db: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await db.from('notas_transacao').select('transacao_id, nota').limit(10000)
  if (error) falha('ler as observações', error)
  return Object.fromEntries((data ?? []).map((n) => [String(n.transacao_id), String(n.nota)]))
}

// `contaId` limita a uma conta (extrato); sem ele vêm as de todas as contas.
export async function listarTransacoes(db: SupabaseClient, desdeISO: string, contaId?: string): Promise<TransacaoBruta[]> {
  let consulta = db
    .from('transacoes_bancarias')
    .select('id, descricao, valor, tipo, data, categoria, parcela_atual, parcela_total, fatura_mes_previsto, contas_bancarias(tipo)')
    .gte('data', desdeISO)
    .order('data', { ascending: false })
    .limit(5000)
  if (contaId) consulta = consulta.eq('conta_id', contaId)
  const { data, error } = await consulta
  if (error) falha('ler as movimentações', error)
  const notas = await listarNotas(db)
  return ((data ?? []) as unknown as LinhaTransacao[]).flatMap((l) => {
    const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
    if (!conta) return []
    return [{ id: l.id, descricao: l.descricao, valor: Number(l.valor), tipo: l.tipo, data: l.data, categoria: l.categoria, contaTipo: conta.tipo, parcela: l.parcela_atual && l.parcela_total ? { atual: l.parcela_atual, total: l.parcela_total } : null, faturaMes: l.fatura_mes_previsto, nota: notas[l.id] ?? null }]
  })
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
    .select('nome, saldo, limite_credito, limite_disponivel, fechamento_fatura, vencimento_fatura')
    .eq('tipo', 'CREDIT')
  if (error) falha('ler os cartões', error)
  const apelidos = await listarApelidos(db)
  return (data ?? []).map((c) => ({
    nome: apelidos[String(c.nome)] ?? String(c.nome),
    nomeOriginal: String(c.nome),
    faturaAtual: Number(c.saldo),
    limite: c.limite_credito === null ? null : Number(c.limite_credito),
    limiteDisponivel: c.limite_disponivel === null ? null : Number(c.limite_disponivel),
    fechamento: c.fechamento_fatura ? String(c.fechamento_fatura) : null,
    vencimento: c.vencimento_fatura ? String(c.vencimento_fatura) : null,
  }))
}

export type ContaCorrente = { id: string; nome: string; nomeOriginal?: string; finalNumero: string | null; saldo: number; atualizadaEm: string }

// Contas bancárias (não cartão). O saldo é o da última sincronização, que roda 1x por dia.
export async function listarContas(db: SupabaseClient): Promise<ContaCorrente[]> {
  const { data, error } = await db
    .from('contas_bancarias')
    .select('id, nome, final_numero, saldo, atualizada_em')
    .eq('tipo', 'BANK')
    .order('nome')
  if (error) falha('ler as contas', error)
  const apelidos = await listarApelidos(db)
  return (data ?? []).map((c) => ({
    id: String(c.id),
    nome: apelidos[String(c.nome)] ?? String(c.nome),
    nomeOriginal: String(c.nome),
    finalNumero: c.final_numero === null ? null : String(c.final_numero),
    saldo: Number(c.saldo),
    atualizadaEm: String(c.atualizada_em),
  }))
}

export async function listarInvestimentos(db: SupabaseClient): Promise<Investimento[]> {
  const { data, error } = await db.from('investimentos').select('id, nome, tipo, subtipo, saldo, valor_aplicado')
  if (error) falha('ler os investimentos', error)
  return (data ?? []).map((i) => ({
    id: String(i.id),
    nome: String(i.nome),
    tipo: String(i.tipo ?? ''),
    subtipo: i.subtipo === null ? null : String(i.subtipo),
    saldo: Number(i.saldo),
    valorAplicado: i.valor_aplicado === null ? null : Number(i.valor_aplicado),
  }))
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
