import { GRUPO_OUTROS } from '@/lib/financas/categorias'
import {
  dataParaISO, validarDataLancamento, validarDescricaoLancamento, validarGrupo, validarNomeConta, validarNota,
  validarSaldoInicial, validarTipoLancamento, validarValor, valorGravado, type TipoLancamento,
} from '@/lib/financas/manual'
import { validarSub } from '@/lib/financas/validar'
import type { RespostaAcao } from './personalizacao'

// Contas e lançamentos manuais (ex.: gastos em dinheiro). Só regras; o banco de dados entra pelo repositório.
// Só se mexe no que é manual: o que veio do banco nunca é alterado ou apagado por aqui.

export type ManualRepo = {
  obterCasaId(): Promise<string | null>
  // Conta visível para a pessoa (RLS); `manual` diz se ela foi criada à mão.
  conta(contaId: string): Promise<{ tipo: 'BANK' | 'CREDIT'; manual: boolean } | null>
  criarConta(casaId: string, nome: string, saldoInicial: number): Promise<'ok' | 'repetida'>
  contarLancamentos(contaId: string): Promise<number>
  apagarConta(contaId: string): Promise<void>
  // Lançamento manual visível para a pessoa, com o tipo da conta dele; vazio se não existe ou veio do banco.
  lancamentoManual(id: string): Promise<{ contaTipo: 'BANK' | 'CREDIT' } | null>
  criarLancamento(casaId: string, e: { contaId: string; descricao: string; valor: number; tipo: 'DEBIT' | 'CREDIT'; dataISO: string }): Promise<string>
  atualizarLancamento(id: string, e: { descricao: string; valor: number; tipo: 'DEBIT' | 'CREDIT'; dataISO: string }): Promise<void>
  apagarLancamento(id: string): Promise<void>
  salvarRegraTransacao(casaId: string, id: string, grupo: string, sub?: string | null): Promise<void>
  apagarRegraTransacao(id: string): Promise<void>
  salvarNota(casaId: string, id: string, nota: string): Promise<void>
  removerNota(id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar lançamento manual:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

export function criarContaManual(repo: ManualRepo, e: { nome: unknown; saldoInicial?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const nome = validarNomeConta(e.nome)
    if (!nome.ok) return nome
    const saldo = validarSaldoInicial(e.saldoInicial)
    if (!saldo.ok) return saldo
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    return (await repo.criarConta(casaId, nome.valor, saldo.valor)) === 'repetida' ? { ok: false, erro: 'Você já tem uma conta manual com esse nome.' } : { ok: true }
  })
}

export function apagarContaManual(repo: ManualRepo, contaId: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(contaId)) return { ok: false, erro: 'Conta não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    const conta = await repo.conta(contaId)
    if (!conta || !conta.manual) return { ok: false, erro: 'Só dá para apagar contas criadas por você.' }
    if ((await repo.contarLancamentos(contaId)) > 0) return { ok: false, erro: 'Apague antes os lançamentos desta conta.' }
    await repo.apagarConta(contaId)
    return { ok: true }
  })
}

type EntradaLancamento = { descricao: unknown; valor: unknown; tipo: unknown; data: unknown; grupo?: unknown; sub?: unknown; nota?: unknown }

function conferirCampos(e: EntradaLancamento, hoje: string) {
  const descricao = validarDescricaoLancamento(e.descricao)
  if (!descricao.ok) return descricao
  const valor = validarValor(e.valor)
  if (!valor.ok) return valor
  const tipo = validarTipoLancamento(e.tipo)
  if (!tipo.ok) return tipo
  const data = validarDataLancamento(e.data, hoje)
  if (!data.ok) return data
  const grupo = e.grupo === undefined || e.grupo === null || e.grupo === '' ? ({ ok: true, valor: GRUPO_OUTROS } as const) : validarGrupo(e.grupo)
  if (!grupo.ok) return grupo
  // A subcategoria só vale com uma categoria de verdade (nunca com "Outros" por omissão).
  const sub = validarSub(e.sub)
  if (!sub.ok) return sub
  if (sub.valor !== null && grupo.valor === GRUPO_OUTROS) return { ok: false as const, erro: 'Escolha a categoria antes da subcategoria.' }
  const nota = validarNota(e.nota)
  if (!nota.ok) return nota
  return { ok: true as const, dados: { descricao: descricao.valor, valor: valor.valor, tipo: tipo.valor as TipoLancamento, dia: data.valor, grupo: grupo.valor, sub: sub.valor, nota: nota.valor } }
}

async function guardarCategoriaENota(repo: ManualRepo, casaId: string, id: string, grupo: string, sub: string | null, nota: string) {
  if (grupo === GRUPO_OUTROS) await repo.apagarRegraTransacao(id)
  else if (sub) await repo.salvarRegraTransacao(casaId, id, grupo, sub)
  else await repo.salvarRegraTransacao(casaId, id, grupo)
  if (nota) await repo.salvarNota(casaId, id, nota)
  else await repo.removerNota(id)
}

export function criarLancamento(repo: ManualRepo, e: EntradaLancamento & { contaId: unknown }, hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.contaId)) return { ok: false, erro: 'Escolha a conta.' }
    const c = conferirCampos(e, hoje)
    if (!c.ok) return c
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const conta = await repo.conta(e.contaId)
    if (!conta) return { ok: false, erro: 'Conta não encontrada.' }
    const { valor, tipo } = valorGravado(conta.tipo, c.dados.tipo, c.dados.valor)
    const id = await repo.criarLancamento(casaId, { contaId: e.contaId, descricao: c.dados.descricao, valor, tipo, dataISO: dataParaISO(c.dados.dia) })
    await guardarCategoriaENota(repo, casaId, id, c.dados.grupo, c.dados.sub, c.dados.nota)
    return { ok: true }
  })
}

export function atualizarLancamento(repo: ManualRepo, e: EntradaLancamento & { id: unknown }, hoje: string): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.id)) return { ok: false, erro: 'Lançamento não encontrado.' }
    const c = conferirCampos(e, hoje)
    if (!c.ok) return c
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const atual = await repo.lancamentoManual(e.id)
    if (!atual) return { ok: false, erro: 'Só dá para editar o que você lançou à mão.' }
    const { valor, tipo } = valorGravado(atual.contaTipo, c.dados.tipo, c.dados.valor)
    await repo.atualizarLancamento(e.id, { descricao: c.dados.descricao, valor, tipo, dataISO: dataParaISO(c.dados.dia) })
    await guardarCategoriaENota(repo, casaId, e.id, c.dados.grupo, c.dados.sub, c.dados.nota)
    return { ok: true }
  })
}

export function apagarLancamento(repo: ManualRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(id)) return { ok: false, erro: 'Lançamento não encontrado.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.lancamentoManual(id))) return { ok: false, erro: 'Só dá para apagar o que você lançou à mão.' }
    await repo.apagarLancamento(id)
    return { ok: true }
  })
}
