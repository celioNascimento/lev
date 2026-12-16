'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import type { Avisar } from '@/services/quadro-avisos'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { criarContasAPagarRepo } from '@/services/contas-a-pagar-repo'
import { criarManualRepo } from '@/services/manual-repo'
import { criarVeiculoGastosRepo } from '@/services/veiculo-gastos-repo'
import { criarVeiculoKmRepo } from '@/services/veiculo-km-repo'
import { criarManutencaoRepo } from '@/services/veiculo-manutencao-repo'
import { criarVencimentosRepo } from '@/services/veiculo-vencimentos-repo'
import { ERRO_DECISAO_FALHA, confirmarPedidoDoMuse, contarPedidosPendentes, recusarPedidoDoMuse, type QuemDecide, type RespostaDeDecisao } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'
import { criarAvisadorDoServidor } from '@/services/quadro-avisos-repo'
import { criarCustosRepo } from '@/services/quadro-custos-repo'
import { criarAvisosDoQuadro } from '@/services/muse-avisos'
import { criarAvisosRepo } from '@/services/muse-avisos-repo'
import { criarAgendaRepo } from '@/services/quadro-repo'

// Confirmar e recusar os pedidos do Muse. Quem decide (e o nível de segurança) vem da SESSÃO, nunca do pedido do navegador:
// o serviço só deixa o dono do pedido, adulto com senha + código, decidir.

async function quem(): Promise<QuemDecide | null> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const papel = await criarChavesRepo(criarClienteAdmin()).papel(usuario.id)
  return { userId: usuario.id, papel, nivel: data?.currentLevel === 'aal2' ? 'aal2' : data?.currentLevel === 'aal1' ? 'aal1' : null, agora: new Date() }
}

// O aviso aos convidados roda depois da resposta (after) e nunca atrapalha: sem as chaves VAPID, simplesmente não chega.
// Respeita a chave "Casa e família" de cada convidado.
function avisarDepois(admin: ReturnType<typeof criarClienteAdmin>): Avisar {
  const avisador = criarAvisadorDoServidor(admin)
  return async (ids, aviso) => { after(() => avisador(ids, aviso)) }
}

// Veículos do Muse são só da casa Família: os repositórios nascem sempre no espaço "familia", seja qual for o seletor do app.
function veiculosDaFamilia(db: Awaited<ReturnType<typeof criarClienteServidor>>, admin: ReturnType<typeof criarClienteAdmin>) {
  return { km: criarVeiculoKmRepo(db, admin, 'familia'), gastos: criarVeiculoGastosRepo(db, admin, 'familia'), manutencao: criarManutencaoRepo(db, admin, 'familia'), vencimentos: criarVencimentosRepo(db, admin, 'familia') }
}

function atualizarTelas() {
  revalidatePath('/seguranca/muse')
  revalidatePath('/pedidos-do-muse')
  revalidatePath('/quadro', 'layout')
  revalidatePath('/contas', 'layout')
  revalidatePath('/veiculos', 'layout')
  revalidatePath('/', 'layout')
}

// `quemVe` só vale no pedido de plano ("so_eu" ou "adultos"); nos outros pedidos é ignorado.
export async function confirmarPedidoAcao(id: unknown, quemVe?: unknown): Promise<RespostaDeDecisao> {
  try {
    const q = await quem()
    if (!q) return { ok: false, erro: 'Entre no Levia de novo para continuar.' }
    const db = await criarClienteServidor()
    const admin = criarClienteAdmin()
    // O Muse só enxerga a casa Família, então a conta e o gasto nascem sempre no espaço "familia", seja qual for o seletor do app.
    const r = await confirmarPedidoDoMuse(criarDecisoesRepo(admin), criarAgendaRepo(db, admin), criarContasAPagarRepo(db, admin, 'familia'), criarManualRepo(db, admin, 'familia'), q, id, diaDeHoje(), avisarDepois(admin), { custos: criarCustosRepo(db, admin), quemVe }, veiculosDaFamilia(db, admin), criarAvisosDoQuadro(criarAvisosRepo(admin)))
    if (r.ok) atualizarTelas()
    return r
  } catch (e) {
    console.error('Falha ao confirmar o pedido do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_DECISAO_FALHA }
  }
}

export async function recusarPedidoAcao(id: unknown): Promise<RespostaDeDecisao> {
  try {
    const q = await quem()
    if (!q) return { ok: false, erro: 'Entre no Levia de novo para continuar.' }
    const r = await recusarPedidoDoMuse(criarDecisoesRepo(criarClienteAdmin()), q, id)
    if (r.ok) atualizarTelas()
    return r
  } catch (e) {
    console.error('Falha ao recusar o pedido do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_DECISAO_FALHA }
  }
}

// Quantos pedidos do Muse esperam decisão de quem está logado (para o número no ☰). Sem sessão ou com falha: null, e o ☰ não mostra nada.
export async function contarPedidosAcao(): Promise<number | null> {
  try {
    const usuario = await obterUsuarioAtual()
    if (!usuario) return null
    return await contarPedidosPendentes(criarDecisoesRepo(criarClienteAdmin()), usuario.id, new Date())
  } catch {
    return null
  }
}
