'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { diaDeHoje } from '@/lib/financas/periodo'
import { itemIdsDaVercel, lerCredenciaisPluggy } from '@/lib/pluggy-config'
import { AVISO_SEM_CONEXAO, conexaoBancariaLigada } from '@/lib/recursos'
import * as caixa from '@/services/caixa'
import { sincronizarTudo } from '@/services/sincronizar-tudo'
import { criarBancoRepo } from '@/services/banco-repo'
import { contextoDoQuadro } from '@/services/quadro-repo'
import * as cb from '@/services/consentimento-bancario'
import { criarConsentimentoBancarioDeps, gravarConsentimentoDaConexao } from '@/services/consentimento-bancario-repo'
import * as im from '@/services/item-manual'
import { criarClientePluggy } from '@/services/pluggy/cliente'
import * as ci from '@/services/categoria-investimento'
import { criarCategoriaInvestimentoRepo } from '@/services/categoria-investimento-repo'
import { criarCaixaRepo } from '@/services/caixa-repo'
import * as dv from '@/services/divisoes'
import { criarDivisoesRepo } from '@/services/divisoes-repo'
import * as df from '@/services/datas-familia'
import { criarMinhaDataRepo } from '@/services/datas-familia-repo'
import * as pf from '@/services/perfil'
import { criarPerfilRepo } from '@/services/perfil-repo'
import * as oc from '@/services/ocultacoes'
import { criarOcultacoesRepo, ocultasDaPessoaEntre } from '@/services/ocultacoes-repo'
import { recusarSeOculta } from '@/services/ocultas'
import * as fe from '@/services/fatura-exata'
import { criarFaturaExataRepo } from '@/services/fatura-exata-repo'
import * as me from '@/services/mover-espaco'
import * as mi from '@/services/mover-investimento'
import { criarMoverInvestimentoRepo } from '@/services/mover-investimento-repo'
import { criarMoverEspacoRepo } from '@/services/mover-espaco-repo'
import * as m from '@/services/manual'
import { criarManualRepo } from '@/services/manual-repo'
import * as cc from '@/services/conciliacao'
import { parecidosParaNovoLancamento } from '@/services/conciliacao-pares'
import type { CandidatoBanco } from '@/lib/financas/pares-manual-banco'
import { criarConciliacaoRepo } from '@/services/conciliacao-repo'
import * as cp from '@/services/contas-a-pagar'
import { criarContasAPagarRepo } from '@/services/contas-a-pagar-repo'
import * as o from '@/services/orcamentos'
import { criarOrcamentosRepo } from '@/services/orcamentos-repo'
import * as p from '@/services/personalizacao'
import * as tg from '@/services/tags'
import { criarTagsRepo } from '@/services/tags-repo'
import * as t from '@/services/transferencias'
import { criarTransferenciasRepo } from '@/services/transferencias-repo'
import { criarPersonalizacaoRepo } from '@/services/personalizacao-repo'
import { avisarEstourosDeTodasAsCasas } from '@/services/avisos-orcamento-agora'
import { avisarOrcamentoDepois } from './avisar-orcamento'

// Ações chamadas pelas telas de Contas. Cada uma confere o login antes de qualquer coisa; a
// casa e o segundo fator são conferidos de novo dentro do serviço (obterCasaId).

const NEGADO: p.RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function repo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarPersonalizacaoRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido())
}

async function executar(f: (r: NonNullable<Awaited<ReturnType<typeof repo>>>) => Promise<p.RespostaAcao>, { gravaGasto = false }: { gravaGasto?: boolean } = {}): Promise<p.RespostaAcao> {
  const r = await repo()
  if (!r) return NEGADO
  const resposta = await f(r)
  if (resposta.ok) {
    revalidatePath('/contas', 'layout')
    // Trocar a categoria de um gasto pode estourar um orçamento: confere em segundo plano.
    if (gravaGasto) await avisarOrcamentoDepois()
  }
  return resposta
}

// Compra que a própria pessoa escondeu não entra em tag, projeto nem regra por nome (a tela já esconde; aqui o servidor recusa também).
async function recusarOculta(ids: unknown): Promise<p.RespostaAcao | null> {
  if (!(await obterUsuarioAtual())) return NEGADO
  const db = await criarClienteDoEspaco()
  return recusarSeOculta({ ocultasEntre: (l) => ocultasDaPessoaEntre(db, l) }, ids)
}

const temTrecho = (t: unknown) => typeof t === 'string' ? t.trim() !== '' : Boolean(t)

export async function corrigirCategoriaAcao(e: p.EntradaCorrecao) {
  if (temTrecho(e.trecho)) {
    const recusa = await recusarOculta(e.transacaoId)
    if (recusa) return recusa
  }
  return executar((r) => p.corrigirCategoria(r, e), { gravaGasto: true })
}

export async function corrigirCategoriaRendaAcao(e: p.EntradaCorrecaoRenda) {
  if (temTrecho(e.trecho)) {
    const recusa = await recusarOculta(e.transacaoId)
    if (recusa) return recusa
  }
  return executar((r) => p.corrigirCategoriaRenda(r, e))
}

// Dividir um lançamento em várias categorias (ex.: salário + 13º) e desfazer a divisão.
async function executarDivisao(f: (r: dv.DivisoesRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarDivisoesRepo(await criarClienteDoEspaco(), criarClienteAdmin()))
  if (resposta.ok) {
    revalidatePath('/contas', 'layout')
    // Dividir ou desfazer a divisão muda o gasto de cada categoria: confere o orçamento em segundo plano.
    await avisarOrcamentoDepois()
  }
  return resposta
}

export async function dividirLancamentoAcao(e: dv.EntradaDivisao) {
  // Dividir por todas as parcelas não vale numa compra oculta: a divisão vale só para ela.
  if (e.todasParcelas) {
    const recusa = await recusarOculta(e.transacaoId)
    if (recusa) return recusa
  }
  return executarDivisao((r) => dv.dividirLancamento(r, e))
}

export async function lerDivisaoAcao(e: { transacaoId: unknown }): Promise<dv.RespostaDivisao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  return dv.lerDivisao(criarDivisoesRepo(await criarClienteDoEspaco(), criarClienteAdmin()), e)
}

export async function desfazerDivisaoAcao(e: { transacaoId: unknown }) {
  return executarDivisao((r) => dv.desfazerDivisao(r, e))
}

// Presente oculto: esconder um lançamento da Família de um membro (ou da casa toda) até uma data, e mostrar de novo.
// Como categorizar e dividir, vale em "Tudo": o lançamento já pertence a uma casa e o banco confere o resto.
async function executarOcultacao(f: (r: oc.OcultacoesRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarOcultacoesRepo(await criarClienteDoEspaco(), criarClienteAdmin(), usuario.id))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function ocultarLancamentoAcao(e: oc.EntradaOcultacao) {
  return executarOcultacao((r) => oc.ocultarLancamento(r, e))
}

export async function mostrarLancamentoAcao(e: { transacaoId: unknown }) {
  return executarOcultacao((r) => oc.mostrarLancamento(r, e))
}

export async function lerOcultacaoAcao(e: { transacaoId: unknown }): Promise<oc.RespostaOcultacao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  return oc.lerOcultacao(criarOcultacoesRepo(await criarClienteDoEspaco(), criarClienteAdmin(), usuario.id), e)
}

// O que a folha "Ocultar por um tempo" precisa para abrir (hoje, as outras pessoas da casa, parcelas e a ocultação atual).
export async function abrirOcultacaoAcao(e: { transacaoId: unknown }): Promise<oc.RespostaAbrirOcultacao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  return oc.abrirOcultacao(criarOcultacoesRepo(await criarClienteDoEspaco(), criarClienteAdmin(), usuario.id), e)
}

// O nome da pessoa (pedido no primeiro acesso e editável em Configurações). Vale nos dois espaços: não depende de Meu/Família.
export async function salvarMeuNomeAcao(e: { nome: unknown }): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await pf.salvarMeuNome(criarPerfilRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), e)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

// O aniversário da própria pessoa (Configurações > Meu perfil). `null` tira a data. Vale nos dois espaços: não depende de Meu/Família.
export async function salvarMinhaDataAcao(e: { dia: unknown; mes: unknown; ano?: unknown } | null): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await df.salvarMinhaData(criarMinhaDataRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), e, diaDeHoje())
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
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

export async function criarCategoriaRendaAcao(e: { nome: unknown }) {
  return executar((r) => p.criarCategoriaRenda(r, e))
}

export async function renomearCategoriaRendaAcao(e: { de: unknown; para: unknown }) {
  return executar((r) => p.renomearCategoriaRenda(r, e))
}

export async function apagarCategoriaRendaAcao(e: { nome: unknown }) {
  return executar((r) => p.apagarCategoriaRenda(r, e))
}

export async function salvarApelidoBancoAcao(e: { original: unknown; apelido: unknown }) {
  return executar((r) => p.salvarApelidoBanco(r, e))
}

export async function salvarNotaAcao(e: { transacaoId: unknown; nota: unknown }) {
  return executar((r) => p.salvarNota(r, e))
}

// Contas e lançamentos manuais (ex.: gastos em dinheiro).
async function executarManual(f: (r: m.ManualRepo) => Promise<p.RespostaAcao>, { gravaGasto = false }: { gravaGasto?: boolean } = {}): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarManualRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) {
    revalidatePath('/contas', 'layout')
    // Um gasto novo ou alterado pode ter estourado um orçamento: confere em segundo plano.
    if (gravaGasto) await avisarOrcamentoDepois()
  }
  return resposta
}

export async function criarContaManualAcao(e: { nome: unknown; saldoInicial?: unknown }) {
  return executarManual((r) => m.criarContaManual(r, e))
}

export async function apagarContaManualAcao(contaId: unknown) {
  return executarManual((r) => m.apagarContaManual(r, contaId))
}

export async function criarLancamentoAcao(e: Parameters<typeof m.criarLancamento>[1]) {
  return executarManual((r) => m.criarLancamento(r, e, diaDeHoje()), { gravaGasto: true })
}

export async function atualizarLancamentoAcao(e: Parameters<typeof m.atualizarLancamento>[1]) {
  return executarManual((r) => m.atualizarLancamento(r, e, diaDeHoje()), { gravaGasto: true })
}

export async function apagarLancamentoAcao(id: unknown) {
  return executarManual((r) => m.apagarLancamento(r, id))
}

// Lançamento à mão × lançamento do banco que são o mesmo gasto: prévia, juntar ("É o mesmo") e recusar ("São dois").
// Como categorizar, vale em "Tudo": o lançamento já pertence a uma casa; o banco confere que os dois são da mesma.
async function executarConciliacao<T>(f: (r: cc.ConciliacaoRepo) => Promise<T>, negado: T): Promise<T> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return negado
  return f(criarConciliacaoRepo(await criarClienteDoEspaco(), criarClienteAdmin()))
}

const SESSAO_EXPIRADA = { ok: false as const, erro: 'Sua sessão expirou. Entre de novo.' }

export async function previaParAcao(e: { manualId: unknown; bancoId: unknown }): Promise<cc.RespostaConciliacao> {
  return executarConciliacao<cc.RespostaConciliacao>((r) => cc.previaConsolidacao(r, e), SESSAO_EXPIRADA)
}

export async function consolidarParAcao(e: { manualId: unknown; bancoId: unknown }): Promise<cc.RespostaConciliacao> {
  const resposta = await executarConciliacao<cc.RespostaConciliacao>((r) => cc.consolidarPar(r, e), SESSAO_EXPIRADA)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function recusarParAcao(e: { manualId: unknown; bancoId: unknown }): Promise<cc.RespostaRecusa> {
  const resposta = await executarConciliacao<cc.RespostaRecusa>((r) => cc.recusarPar(r, e), SESSAO_EXPIRADA)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

// Antes de lançar à mão: o banco já trouxe algo parecido? Sem login ou com falha, lista vazia (o aviso nunca impede de lançar).
export async function buscarParecidosAcao(e: { tipo: unknown; valor: unknown; data: unknown; contaId?: unknown }): Promise<CandidatoBanco[]> {
  if (!(await obterUsuarioAtual())) return []
  const db = await criarClienteDoEspaco()
  return parecidosParaNovoLancamento(db, criarConciliacaoRepo(db, criarClienteAdmin()), e)
}

// Dinheiro que não saiu da casa: saque e Pix para alguém da casa.
async function executarInterna(f: (r: t.TransferenciasRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarTransferenciasRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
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
async function executarCaixa(f: (r: caixa.CaixaRepo) => Promise<p.RespostaAcao>, { gravaGasto = false }: { gravaGasto?: boolean } = {}): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarCaixaRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) {
    revalidatePath('/contas', 'layout')
    // Mover um gasto de mês (ou voltar ao mês padrão) muda o gasto do mês atual: confere o orçamento em segundo plano.
    if (gravaGasto) await avisarOrcamentoDepois()
  }
  return resposta
}

export async function escolherMesFaturaAcao(e: { transacaoId: unknown; mes: unknown; cartaoId?: unknown }) {
  return executarCaixa((r) => caixa.escolherMesFatura(r, e))
}

// "Esse gasto é de outro mês": compra que a própria pessoa escondeu (presente oculto) não pode ser movida; o servidor recusa também.
export async function escolherMesGastoAcao(e: { transacaoId: unknown; mes: unknown }) {
  const recusa = await recusarOculta(e.transacaoId)
  if (recusa) return recusa
  return executarCaixa((r) => caixa.escolherMesGasto(r, e), { gravaGasto: true })
}

export async function desfazerMesGastoAcao(e: { transacaoId: unknown }) {
  return executarCaixa((r) => caixa.desfazerMesGasto(r, e), { gravaGasto: true })
}

// Fatura exata: total digitado do app por mês e a fatura de cada compra do cartão.
async function executarFatura(f: (r: fe.FaturaExataRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarFaturaExataRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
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

// Confirma a fatura que fechou: trocas de compra + total do app + dia do fechamento (ver services/fatura-exata.ts).
export async function confirmarFaturaAcao(e: { contaId: unknown; mes: unknown; total: unknown; fechamento: unknown; trocas: unknown }) {
  return executarFatura((r) => fe.confirmarFatura(r, e))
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
  const resposta = await f(criarCategoriaInvestimentoRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function definirCategoriaInvestimentoAcao(e: { investimentoIds: unknown; categoria: unknown }) {
  return executarCategoriaInvestimento((r) => ci.definirCategoriaInvestimento(r, e))
}

export async function tirarCategoriaInvestimentoAcao(e: { investimentoIds: unknown }) {
  return executarCategoriaInvestimento((r) => ci.tirarCategoriaInvestimento(r, e))
}

// Tetos por categoria e por subcategoria, gravados de uma vez pela tela de Orçamentos.
async function executarOrcamentos(f: (r: o.OrcamentosRepo) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarOrcamentosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function salvarOrcamentosAcao(e: { itens: unknown }) {
  return executarOrcamentos((r) => o.salvarOrcamentos(r, e))
}

export async function removerOrcamentoSubAcao(e: { grupo: unknown; sub: unknown }) {
  return executarOrcamentos((r) => o.removerOrcamentoSub(r, e))
}

export async function excluirOrcamentoLinhaAcao(e: { grupo: unknown; sub?: unknown }) {
  return executarOrcamentos((r) => o.excluirOrcamentoLinha(r, e))
}

export async function incluirOrcamentoLinhaAcao(e: { grupo: unknown; sub?: unknown; teto: unknown }) {
  return executarOrcamentos((r) => o.incluirOrcamentoLinha(r, e))
}

// Contas a pagar: cadastrar, marcar como paga (banco ou dinheiro), desmarcar, encerrar e excluir.
async function executarContasAPagar(f: (r: cp.ContasAPagarRepo, manual: ReturnType<typeof criarManualRepo>) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const db = await criarClienteDoEspaco()
  const admin = criarClienteAdmin()
  const espaco = await lerEspacoDoPedido()
  const resposta = await f(criarContasAPagarRepo(db, admin, espaco), criarManualRepo(db, admin, espaco))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function criarContaAPagarAcao(e: Parameters<typeof cp.criarContaAPagar>[1]) {
  return executarContasAPagar((r) => cp.criarContaAPagar(r, e, diaDeHoje()))
}

export async function criarContaDaSaidaAcao(e: Parameters<typeof cp.criarContaDaSaida>[1]) {
  return executarContasAPagar((r) => cp.criarContaDaSaida(r, e, diaDeHoje()))
}

export async function editarContaAPagarAcao(e: Parameters<typeof cp.editarContaAPagar>[1]) {
  return executarContasAPagar((r) => cp.editarContaAPagar(r, e))
}

export async function definirValorDoMesAcao(e: { contaId: unknown; competencia: unknown; valor: unknown }) {
  return executarContasAPagar((r) => cp.definirValorDoMes(r, e, diaDeHoje()))
}

export async function voltarAoEstimadoAcao(e: { contaId: unknown; competencia: unknown }) {
  return executarContasAPagar((r) => cp.voltarAoEstimado(r, e))
}

export async function encerrarContaAPagarAcao(e: { id: unknown; mes: unknown }) {
  return executarContasAPagar((r) => cp.encerrarContaAPagar(r, e))
}

export async function excluirContaAPagarAcao(id: unknown) {
  return executarContasAPagar((r) => cp.excluirContaAPagar(r, id))
}

export async function marcarContaPagaAcao(e: Parameters<typeof cp.marcarContaPaga>[2]) {
  return executarContasAPagar((r, manual) => cp.marcarContaPaga(r, manual, e, diaDeHoje()))
}

export async function confirmarPagamentoExtratoAcao(e: { contaId: unknown; competencia: unknown; transacaoId: unknown }) {
  return executarContasAPagar((r) => cp.confirmarPagamentoExtrato(r, e))
}

export async function vincularAoExtratoAcao(e: { contaId: unknown; competencia: unknown; transacaoId: unknown }) {
  return executarContasAPagar((r) => cp.vincularAoExtrato(r, e))
}

export async function recusarSugestaoAcao(e: { contaId: unknown; competencia: unknown; transacaoId: unknown }) {
  return executarContasAPagar((r) => cp.recusarSugestao(r, e))
}

export async function resolverDuplicidadeAcao(e: { contaId: unknown; competencia: unknown; transacaoId: unknown; mesmo: unknown }) {
  return executarContasAPagar((r, manual) => cp.resolverDuplicidade(r, manual, e))
}

export async function desmarcarContaPagaAcao(e: { contaId: unknown; competencia: unknown }) {
  return executarContasAPagar((r, manual) => cp.desmarcarContaPaga(r, manual, e))
}

// Tags nos gastos (Viagem, Aniversário...): criar, ajustar, apagar e marcar compras.
async function executarTags<T extends p.RespostaAcao>(f: (r: tg.TagsRepo) => Promise<T>): Promise<T | p.RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarTagsRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function criarTagAcao(e: { nome: unknown; foraDaMedia?: unknown; inicio?: unknown; fim?: unknown }) {
  return executarTags((r) => tg.criarTag(r, e))
}

export async function atualizarTagAcao(e: { tagId: unknown; nome: unknown; foraDaMedia?: unknown; inicio?: unknown; fim?: unknown }) {
  return executarTags((r) => tg.atualizarTag(r, e))
}

export async function apagarTagAcao(e: { tagId: unknown }) {
  return executarTags((r) => tg.apagarTag(r, e))
}

export async function marcarComTagAcao(e: { tagId: unknown; transacaoIds: unknown }) {
  const recusa = await recusarOculta(e.transacaoIds)
  if (recusa) return recusa
  return executarTags((r) => tg.marcarComTag(r, e))
}

export async function tirarDaTagAcao(e: { tagId: unknown; transacaoIds: unknown }) {
  return executarTags((r) => tg.tirarDaTag(r, e))
}

// Lê os bancos conectados em segundo plano (a pessoa não espera). Repetir é seguro: só grava e atualiza.
function lerBancosEmSegundoPlano({ atualizarAntes = false }: { atualizarAntes?: boolean } = {}) {
  after(async () => {
    try {
      await sincronizarTudo({ atualizarAntes })
      // Lançamentos novos do banco podem ter estourado algum orçamento.
      await avisarEstourosDeTodasAsCasas(criarClienteAdmin())
    } catch (e) {
      console.error('falha na leitura em segundo plano:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  })
}

// "Atualizar agora": só quem é da casa com segundo fator pode pedir.
export async function atualizarAgoraAcao(): Promise<p.RespostaAcao> {
  if (!conexaoBancariaLigada()) return { ok: false, erro: AVISO_SEM_CONEXAO }
  try {
    const usuario = await obterUsuarioAtual()
    if (!usuario) return NEGADO
    // Só adulto pede a leitura: filho e tablet não veem o dinheiro (quem não tem família segue como antes).
    const contexto = await contextoDoQuadro(await criarClienteServidor()).catch(() => null)
    if (contexto && contexto.papel !== 'adulto') return { ok: false, erro: 'Só adultos da família podem atualizar os saldos.' }
    await criarPersonalizacaoRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()).obterCasaId()
    lerBancosEmSegundoPlano({ atualizarAntes: true })
    revalidatePath('/contas', 'layout')
    return { ok: true }
  } catch (e) {
    console.error('falha ao pedir a atualização:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível atualizar agora. Tente de novo em instantes.' }
  }
}

// Item ID colado à mão (ou removido, se a conexão nunca carregou). O servidor confere tudo; o navegador não é confiável.
async function depsItemManual(): Promise<im.ItemManualDeps | null> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const servico = criarClienteAdmin()
  const pers = criarPersonalizacaoRepo(await criarClienteDoEspaco(), servico, await lerEspacoDoPedido())
  const banco = criarBancoRepo(servico)
  const credenciais = lerCredenciaisPluggy()
  return {
    obterCasaId: () => pers.obterCasaId(),
    buscarItem: (itemId) => criarClientePluggy({ config: { ...credenciais, itemId } }).buscarItem(),
    salvarConexao: (casaId, dados) => banco.salvarConexao(casaId, dados),
    registrarConsentimento: (conexaoId) => gravarConsentimentoDaConexao(servico, usuario.id, conexaoId),
    removerSeNuncaCarregou: (casaId, conexaoId, protegidos) => banco.removerSeNuncaCarregou(casaId, conexaoId, protegidos),
    itemIdsDaVercel: () => itemIdsDaVercel(),
  }
}

export async function guardarItemIdAcao(e: { itemId: unknown; aceite: unknown }): Promise<p.RespostaAcao> {
  if (!conexaoBancariaLigada()) return { ok: false, erro: AVISO_SEM_CONEXAO }
  try {
    const d = await depsItemManual()
    if (!d) return NEGADO
    const resposta = await im.guardarItemId(d, e)
    if (resposta.ok) {
      revalidatePath('/contas', 'layout')
      lerBancosEmSegundoPlano() // se o Pluggy ainda estiver lendo, o cron de pendentes tenta de novo
    }
    return resposta
  } catch (erro) {
    console.error('falha ao guardar o Item ID:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível guardar agora. Tente de novo em instantes.' }
  }
}

export async function removerConexaoAcao(e: { conexaoId: unknown }): Promise<p.RespostaAcao> {
  try {
    const d = await depsItemManual()
    if (!d) return NEGADO
    const resposta = await im.removerConexaoVazia(d, e)
    if (resposta.ok) revalidatePath('/contas', 'layout')
    return resposta
  } catch (erro) {
    console.error('falha ao remover a conexão:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível remover agora. Tente de novo em instantes.' }
  }
}

// Consentimento do Open Finance por conexão (LGPD): registrar (e voltar a ler) e retirar (pausa a leitura; os dados já lidos continuam).
async function depsConsentimento(): Promise<cb.ConsentimentoBancarioDeps | null> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const servico = criarClienteAdmin()
  const pers = criarPersonalizacaoRepo(await criarClienteDoEspaco(), servico, await lerEspacoDoPedido())
  return criarConsentimentoBancarioDeps(servico, usuario.id, () => pers.obterCasaId())
}

export async function registrarConsentimentoBancoAcao(e: { conexaoId: unknown; aceito: unknown }): Promise<p.RespostaAcao> {
  const d = await depsConsentimento()
  if (!d) return NEGADO
  const resposta = await cb.registrarConsentimentoDaConexao(d, e)
  if (resposta.ok) {
    revalidatePath('/contas', 'layout')
    lerBancosEmSegundoPlano() // se a leitura estava pausada, volta a ler agora
  }
  return resposta
}

export async function retirarConsentimentoBancoAcao(e: { conexaoId: unknown }): Promise<p.RespostaAcao> {
  const d = await depsConsentimento()
  if (!d) return NEGADO
  const resposta = await cb.retirarConsentimentoDaConexao(d, e, new Date())
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

// Mover conta ou cartão entre Meu e Família. Não depende do espaço ativo: olha os espaços da própria pessoa (login com RLS).
const SEM_SESSAO_MOVER: me.RespostaMover = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function moverRepo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarMoverEspacoRepo(await criarClienteServidor(), criarClienteAdmin())
}

export async function previaMoverContaAcao(e: { contaId: unknown; destino: unknown }): Promise<me.RespostaMover> {
  const r = await moverRepo()
  return r ? me.previaMoverConta(r, e) : SEM_SESSAO_MOVER
}

export async function moverContaAcao(e: { contaId: unknown; destino: unknown }): Promise<me.RespostaMover> {
  const r = await moverRepo()
  if (!r) return SEM_SESSAO_MOVER
  const resposta = await me.moverConta(r, e)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

// Mover um investimento entre Meu e Família. Também não depende do espaço ativo.
const SEM_SESSAO_MOVER_INV: mi.RespostaMoverInvestimento = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function moverInvestimentoRepo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarMoverInvestimentoRepo(await criarClienteServidor(), criarClienteAdmin())
}

export async function previaMoverInvestimentoAcao(e: { investimentoId: unknown; destino: unknown }): Promise<mi.RespostaMoverInvestimento> {
  const r = await moverInvestimentoRepo()
  return r ? mi.previaMoverInvestimento(r, e) : SEM_SESSAO_MOVER_INV
}

export async function moverInvestimentoAcao(e: { investimentoId: unknown; destino: unknown }): Promise<mi.RespostaMoverInvestimento> {
  const r = await moverInvestimentoRepo()
  if (!r) return SEM_SESSAO_MOVER_INV
  const resposta = await mi.moverInvestimento(r, e)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}
