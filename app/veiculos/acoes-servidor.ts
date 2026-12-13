'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { ocultasDaPessoaEntre } from '@/services/ocultacoes-repo'
import { recusarSeOculta } from '@/services/ocultas'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import type { RespostaAcao } from '@/services/personalizacao'
import { criarManualRepo } from '@/services/manual-repo'
import * as vv from '@/services/veiculo-vencimentos'
import { criarVencimentosRepo } from '@/services/veiculo-vencimentos-repo'
import * as vm from '@/services/veiculo-manutencao'
import { criarManutencaoRepo } from '@/services/veiculo-manutencao-repo'
import * as vg from '@/services/veiculo-gastos'
import { criarVeiculoGastosRepo } from '@/services/veiculo-gastos-repo'
import * as km from '@/services/veiculo-km'
import { criarVeiculoKmRepo } from '@/services/veiculo-km-repo'
import * as vc from '@/services/veiculos'
import { criarVeiculosRepo } from '@/services/veiculos-repo'
import { avisarManutencaoDepois } from './avisar-manutencao'

// Ações chamadas pelas telas de Veículos. Cada uma confere o login antes de qualquer coisa; a casa, o segundo fator
// e o papel de adulto são conferidos de novo dentro do serviço (obterCasaId) e no banco (RLS).

const NEGADO = { ok: false as const, erro: 'Sua sessão expirou. Entre de novo.' }

async function repo() {
  return criarVeiculosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido())
}

async function executar(f: (r: vc.VeiculosRepo) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(await repo())
  if (resposta.ok) revalidatePath('/veiculos', 'layout')
  return resposta
}

// Devolve o id do veículo novo para a tela abrir direto nele.
export async function criarVeiculoAcao(e: vc.EntradaVeiculo): Promise<vc.RespostaCriarVeiculo> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await vc.criarVeiculo(await repo(), e)
  if (resposta.ok) revalidatePath('/veiculos', 'layout')
  return resposta
}

export async function atualizarVeiculoAcao(e: vc.EntradaVeiculo & { id: unknown }) {
  return executar((r) => vc.atualizarVeiculo(r, e))
}

export async function arquivarVeiculoAcao(e: { id: unknown; arquivado: unknown }) {
  return executar((r) => vc.arquivarVeiculo(r, e))
}

export async function apagarVeiculoAcao(id: string) {
  return executar((r) => vc.apagarVeiculo(r, id))
}

// ---- Km e abastecimentos (PR 2) ----

async function executarKm(f: (r: km.VeiculoKmRepo) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = criarVeiculoKmRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido())
  const resposta = await f(r)
  if (resposta.ok) revalidatePath('/veiculos', 'layout')
  return resposta
}

export async function registrarAbastecimentoAcao(e: km.EntradaAbastecimento & { pagamento?: vg.PagamentoAbastecimento }) {
  const resposta = await executarDinheiro((kmRepo, gastos, manual) => vg.registrarAbastecimentoPago(kmRepo, gastos, manual, e))
  if (resposta.ok) await avisarManutencaoDepois(e.veiculoId)
  return resposta
}

export async function atualizarAbastecimentoAcao(e: km.EntradaAbastecimento & { id: unknown }) {
  const resposta = await executarKm((r) => km.atualizarAbastecimento(r, e))
  if (resposta.ok) await avisarManutencaoDepois(e.veiculoId)
  return resposta
}

export async function apagarAbastecimentoAcao(e: { veiculoId: unknown; id: unknown }) {
  return executarKm((r) => km.apagarAbastecimento(r, e))
}

export async function registrarKmAcao(e: km.EntradaLeitura) {
  const resposta = await executarKm((r) => km.registrarLeituraKm(r, e))
  if (resposta.ok) await avisarManutencaoDepois(e.veiculoId)
  return resposta
}

export async function apagarLeituraKmAcao(e: { veiculoId: unknown; id: unknown }) {
  return executarKm((r) => km.apagarLeituraKm(r, e))
}

// ---- Dinheiro (PR 3): marcar compras das Contas como do veículo, lançar gasto à mão, completar abastecimento ----

async function executarDinheiro(f: (kmRepo: km.VeiculoKmRepo, gastos: vg.VeiculoGastosRepo, manual: ReturnType<typeof criarManualRepo>) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const usuarioDb = await criarClienteDoEspaco()
  const servicoDb = criarClienteAdmin()
  const espaco = await lerEspacoDoPedido()
  const resposta = await f(criarVeiculoKmRepo(usuarioDb, servicoDb, espaco), criarVeiculoGastosRepo(usuarioDb, servicoDb, espaco), criarManualRepo(usuarioDb, servicoDb, espaco))
  if (resposta.ok) {
    revalidatePath('/veiculos', 'layout')
    revalidatePath('/contas', 'layout')
  }
  return resposta
}

export async function marcarCompraVeiculoAcao(e: vg.EntradaMarca) {
  // Compra que a própria pessoa escondeu (presente oculto) não entra em veículo.
  if (!(await obterUsuarioAtual())) return NEGADO
  const db = await criarClienteDoEspaco()
  const recusa = await recusarSeOculta({ ocultasEntre: (l) => ocultasDaPessoaEntre(db, l) }, e.transacaoId)
  if (recusa) return recusa
  return executarDinheiro((_k, gastos) => vg.marcarCompraVeiculo(gastos, e))
}

export async function desmarcarCompraVeiculoAcao(e: { transacaoId: unknown }) {
  return executarDinheiro((_k, gastos) => vg.desmarcarCompraVeiculo(gastos, e))
}

export async function lancarGastoVeiculoAcao(e: vg.EntradaGastoEmDinheiro) {
  return executarDinheiro((_k, gastos, manual) => vg.lancarGastoVeiculo(gastos, manual, e))
}

export async function completarAbastecimentoAcao(e: km.EntradaAbastecimento & { gastoId: unknown }) {
  return executarDinheiro((kmRepo, gastos) => vg.completarAbastecimento(kmRepo, gastos, e))
}

// ---- Manutenção (PR 4): itens, serviços feitos e o valor do serviço ----

async function executarManutencao(f: (repo: vm.ManutencaoRepo) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarManutencaoRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) revalidatePath('/veiculos', 'layout')
  return resposta
}

export async function criarPlanosAcao(e: { veiculoId: unknown; itens: unknown }) {
  return executarManutencao((r) => vm.criarPlanos(r, e))
}

export async function atualizarPlanoAcao(e: { veiculoId: unknown; id: unknown; nome: unknown; aCadaKm: unknown; aCadaMeses: unknown }) {
  return executarManutencao((r) => vm.atualizarPlano(r, e))
}

export async function apagarPlanoAcao(e: { veiculoId: unknown; id: unknown }) {
  return executarManutencao((r) => vm.apagarPlano(r, e))
}

export async function registrarServicoAcao(e: vm.EntradaServico) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const usuarioDb = await criarClienteDoEspaco()
  const servicoDb = criarClienteAdmin()
  const espaco = await lerEspacoDoPedido()
  const resposta = await vm.registrarServico({ km: criarVeiculoKmRepo(usuarioDb, servicoDb, espaco), manutencao: criarManutencaoRepo(usuarioDb, servicoDb, espaco), gastos: criarVeiculoGastosRepo(usuarioDb, servicoDb, espaco), manual: criarManualRepo(usuarioDb, servicoDb, espaco) }, e)
  if (resposta.ok) {
    revalidatePath('/veiculos', 'layout')
    revalidatePath('/contas', 'layout')
    await avisarManutencaoDepois(e.veiculoId)
  }
  return resposta
}

export async function apagarServicoAcao(e: { veiculoId: unknown; servicoId: unknown }) {
  return executarManutencao((r) => vm.apagarServico(r, e))
}

// ---- Vencimentos e CNH (PR 5) ----

async function executarVencimento(f: (repo: vv.VencimentosRepo) => Promise<RespostaAcao>, tambemContas = false): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarVencimentosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) {
    revalidatePath('/veiculos', 'layout')
    if (tambemContas) revalidatePath('/contas', 'layout')
  }
  return resposta
}

export async function adicionarVencimentoAcao(e: { veiculoId: unknown; tipo: unknown; nome?: unknown; venceEm: unknown }) {
  return executarVencimento((r) => vv.adicionarVencimento(r, e))
}

export async function adicionarCnhAcao(e: { venceEm: unknown }) {
  return executarVencimento((r) => vv.adicionarCnh(r, e))
}

export async function renovarVencimentoAcao(e: { id: unknown; novaData: unknown }) {
  return executarVencimento((r) => vv.renovarVencimento(r, e))
}

export async function corrigirVencimentoAcao(e: { id: unknown; data: unknown }) {
  return executarVencimento((r) => vv.corrigirVencimento(r, e))
}

export async function apagarVencimentoAcao(id: unknown) {
  return executarVencimento((r) => vv.apagarVencimento(r, id))
}

export async function criarContaDoVencimentoAcao(e: { id: unknown; valor: unknown; data: unknown }) {
  return executarVencimento((r) => vv.criarContaDoVencimento(r, e, diaDeHoje()), true)
}

export async function encerrarContasDoVeiculoAcao(e: { veiculoId: unknown }) {
  return executarVencimento((r) => vv.encerrarContasDoVeiculo(r, e), true)
}
