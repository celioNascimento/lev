'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { diaDeHoje } from '@/lib/financas/periodo'
import { lerCredenciaisPluggy } from '@/lib/pluggy-config'
import { itemIdValido } from '@/lib/pluggy-connect'
import { criarBancoRepo } from '@/services/banco-repo'
import * as caixa from '@/services/caixa'
import * as cb from '@/services/conectar-banco'
import { criarClientePluggy } from '@/services/pluggy/cliente'
import { sincronizar } from '@/services/sincronizacao'
import * as ci from '@/services/categoria-investimento'
import { criarCategoriaInvestimentoRepo } from '@/services/categoria-investimento-repo'
import { criarCaixaRepo } from '@/services/caixa-repo'
import * as fe from '@/services/fatura-exata'
import { criarFaturaExataRepo } from '@/services/fatura-exata-repo'
import * as m from '@/services/manual'
import { criarManualRepo } from '@/services/manual-repo'
import * as p from '@/services/personalizacao'
import * as t from '@/services/transferencias'
import { criarTransferenciasRepo } from '@/services/transferencias-repo'
import { criarPersonalizacaoRepo } from '@/services/personalizacao-repo'

// Ações chamadas pelas telas de Contas. Cada uma confere o login antes de qualquer coisa; a
// casa e o segundo fator são conferidos de novo dentro do serviço (obterCasaId).

const NEGADO: p.RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function repo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarPersonalizacaoRepo(await criarClienteServidor(), criarClienteAdmin())
}

async function executar(f: (r: NonNullable<Awaited<ReturnType<typeof repo>>>) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const r = await repo()
  if (!r) return NEGADO
  const resposta = await f(r)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function corrigirCategoriaAcao(e: p.EntradaCorrecao) {
  return executar((r) => p.corrigirCategoria(r, e))
}

export async function contarSemelhantesAcao(trecho: string): Promise<number> {
  const r = await repo()
  return r ? p.contarSemelhantes(r, trecho) : 0
}

export async function salvarRendaAcao(e: { valor: unknown; desdeMes: unknown }) {
  return executar((r) => p.salvarRenda(r, e))
}

export async function salvarOrcamentoAcao(e: { grupo: unknown; teto: unknown }) {
  return executar((r) => p.salvarOrcamento(r, e))
}

export async function removerOrcamentoAcao(grupo: string) {
  return executar((r) => p.removerOrcamento(r, grupo))
}

export async function salvarConfigCartaoAcao(e: { fechamento: unknown; vencimento: unknown; contar?: unknown }) {
  return executar((r) => p.salvarConfigCartao(r, e))
}

export async function salvarConfigCartaoContaAcao(e: { contaId: unknown; fechamento: unknown; vencimento: unknown }) {
  return executar((r) => p.salvarConfigCartaoConta(r, e))
}

export async function criarCategoriaAcao(e: { nome: unknown }) {
  return executar((r) => p.criarCategoria(r, e))
}

export async function renomearCategoriaAcao(e: { de: unknown; para: unknown }) {
  return executar((r) => p.renomearCategoria(r, e))
}

export async function apagarCategoriaAcao(e: { nome: unknown }) {
  return executar((r) => p.apagarCategoria(r, e))
}

export async function salvarApelidoBancoAcao(e: { original: unknown; apelido: unknown }) {
  return executar((r) => p.salvarApelidoBanco(r, e))
}

export async function salvarNotaAcao(e: { transacaoId: unknown; nota: unknown }) {
  return executar((r) => p.salvarNota(r, e))
}

// Contas e lançamentos manuais (ex.: gastos em dinheiro).
async function executarManual(f: (r: m.ManualRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarManualRepo(await criarClienteServidor(), criarClienteAdmin()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function criarContaManualAcao(e: { nome: unknown; saldoInicial?: unknown }) {
  return executarManual((r) => m.criarContaManual(r, e))
}

export async function apagarContaManualAcao(contaId: unknown) {
  return executarManual((r) => m.apagarContaManual(r, contaId))
}

export async function criarLancamentoAcao(e: Parameters<typeof m.criarLancamento>[1]) {
  return executarManual((r) => m.criarLancamento(r, e, diaDeHoje()))
}

export async function atualizarLancamentoAcao(e: Parameters<typeof m.atualizarLancamento>[1]) {
  return executarManual((r) => m.atualizarLancamento(r, e, diaDeHoje()))
}

export async function apagarLancamentoAcao(id: unknown) {
  return executarManual((r) => m.apagarLancamento(r, id))
}

// Dinheiro que não saiu da casa: saque e Pix para alguém da casa.
async function executarInterna(f: (r: t.TransferenciasRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarTransferenciasRepo(await criarClienteServidor(), criarClienteAdmin()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function marcarSaqueAcao(e: { transacaoId: unknown; contaDestinoId: unknown }) {
  return executarInterna((r) => t.marcarSaque(r, e))
}

export async function marcarPessoaDaCasaAcao(e: { transacaoId: unknown }) {
  return executarInterna((r) => t.marcarPessoaDaCasa(r, e))
}

export async function desfazerInternaAcao(e: { transacaoId: unknown }) {
  return executarInterna((r) => t.desfazerInterna(r, e))
}

// Escolhas do caixa: entrada que vale como renda e mês da fatura paga.
async function executarCaixa(f: (r: caixa.CaixaRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarCaixaRepo(await criarClienteServidor(), criarClienteAdmin()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function marcarRendaAcao(e: { transacaoId: unknown }) {
  return executarCaixa((r) => caixa.marcarRenda(r, e))
}

export async function desmarcarRendaAcao(e: { transacaoId: unknown }) {
  return executarCaixa((r) => caixa.desmarcarRenda(r, e))
}

export async function escolherMesFaturaAcao(e: { transacaoId: unknown; mes: unknown; cartaoId?: unknown }) {
  return executarCaixa((r) => caixa.escolherMesFatura(r, e))
}

// Fatura exata: total digitado do app por mês e a fatura de cada compra do cartão.
async function executarFatura(f: (r: fe.FaturaExataRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarFaturaExataRepo(await criarClienteServidor(), criarClienteAdmin()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function salvarFaturaMesAcao(e: { contaId: unknown; mes: unknown; total: unknown; fechamento?: unknown; vencimento?: unknown }) {
  return executarFatura((r) => fe.salvarFaturaMes(r, e))
}

export async function apagarFaturaMesAcao(e: { contaId: unknown; mes: unknown }) {
  return executarFatura((r) => fe.apagarFaturaMes(r, e))
}

export async function marcarFaturaPagaAcao(e: { contaId: unknown; mes: unknown; pagoEm: unknown }) {
  return executarFatura((r) => fe.marcarFaturaPaga(r, e))
}

export async function desmarcarFaturaPagaAcao(e: { contaId: unknown; mes: unknown }) {
  return executarFatura((r) => fe.desmarcarFaturaPaga(r, e))
}

export async function colocarCompraNaFaturaAcao(e: { transacaoId: unknown; mes: unknown }) {
  return executarFatura((r) => fe.colocarCompraNaFatura(r, e))
}

export async function voltarCompraAoPadraoAcao(e: { transacaoId: unknown }) {
  return executarFatura((r) => fe.voltarCompraAoPadrao(r, e))
}

// Categorias dos investimentos: a pessoa agrupa as aplicações do jeito dela (ex.: Reserva, Longo prazo).
async function executarCategoriaInvestimento(f: (r: ci.CategoriaInvestimentoRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarCategoriaInvestimentoRepo(await criarClienteServidor(), criarClienteAdmin()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function definirCategoriaInvestimentoAcao(e: { investimentoIds: unknown; categoria: unknown }) {
  return executarCategoriaInvestimento((r) => ci.definirCategoriaInvestimento(r, e))
}

export async function tirarCategoriaInvestimentoAcao(e: { investimentoIds: unknown }) {
  return executarCategoriaInvestimento((r) => ci.tirarCategoriaInvestimento(r, e))
}

// Conectar banco pelo app (widget do Pluggy, só Meu Pluggy). O token é curto e só vale para criar uma conexão;
// o id que volta do navegador é conferido no Pluggy antes de ser guardado (services/conectar-banco.ts).
async function depsConectarBanco(): Promise<cb.ConectarBancoDeps | null> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const credenciais = lerCredenciaisPluggy()
  const servico = criarClienteAdmin()
  const pers = criarPersonalizacaoRepo(await criarClienteServidor(), servico)
  const banco = criarBancoRepo(servico)
  return {
    obterCasaId: () => pers.obterCasaId(),
    criarToken: () => criarClientePluggy({ config: credenciais }).criarConnectToken(),
    buscarItem: (itemId) => criarClientePluggy({ config: { ...credenciais, itemId } }).buscarItem(),
    salvarConexao: (casaId, dados) => banco.salvarConexao(casaId, dados),
  }
}

function agendarPrimeiraLeitura(itemId: string) {
  after(async () => {
    try {
      const config = { ...lerCredenciaisPluggy(), itemId, itemIds: [itemId] }
      await sincronizar({ cliente: criarClientePluggy({ config }), repo: criarBancoRepo(criarClienteAdmin()), config })
    } catch (e) {
      console.error('falha na primeira leitura:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  })
}

const FALHA_CONECTAR = 'A conexão com o Pluggy não está pronta. Tente de novo em instantes.'

export async function pedirTokenConexaoAcao(): Promise<cb.RespostaToken> {
  try {
    const d = await depsConectarBanco()
    return d ? await cb.pedirTokenConexao(d) : { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  } catch (e) {
    console.error('falha ao preparar a conexão:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: FALHA_CONECTAR }
  }
}

export async function guardarConexaoAcao(e: { itemId: unknown }): Promise<p.RespostaAcao> {
  try {
    const d = await depsConectarBanco()
    if (!d) return NEGADO
    const resposta = await cb.guardarConexao(d, e)
    if (resposta.ok) {
      revalidatePath('/contas', 'layout')
      // Já começa a carregar os dados, sem a pessoa esperar. Se o Pluggy ainda estiver lendo o banco, o
      // cron de pendentes (a cada 10 minutos) tenta de novo até dar certo.
      if (itemIdValido(e.itemId)) agendarPrimeiraLeitura(e.itemId)
    }
    return resposta
  } catch (erro) {
    console.error('falha ao guardar a conexão:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: FALHA_CONECTAR }
  }
}
