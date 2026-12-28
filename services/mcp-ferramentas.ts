import type { SupabaseClient } from '@supabase/supabase-js'
import type { ContextoDoMcp } from './mcp-acesso'
import { LEITORES, LEITURAS_PRONTAS, type Entrada } from './mcp-leituras'
import { FERRAMENTAS_DE_PEDIDO, PROPOSTAS, proporPeloClaude, verCriadosPeloClaude, verPedidoDoClaude } from './mcp-pedidos'
import { FERRAMENTAS_DO_QUADRO, escreverNoQuadro } from './mcp-quadro'
import { criarQuadroDoClaude } from './mcp-quadro-repo'
import { PEDE_O_CLAUDE, criarPedidosRepo } from './muse-pedidos-repo'

// Conector do Claude: junta as ferramentas prontas (leituras da PR 3, pedidos da PR 4 e Quadro direto da PR 5) e decide quem atende cada uma.
// A permissão da conexão já foi conferida antes (mcp-servidor.ts): uma conexão só de leitura nunca chega a um pedido.

export const FERRAMENTAS_PRONTAS: ReadonlySet<string> = new Set([...LEITURAS_PRONTAS, ...FERRAMENTAS_DE_PEDIDO, ...FERRAMENTAS_DO_QUADRO])

export async function executarFerramenta(admin: SupabaseClient, nome: string, ctx: ContextoDoMcp, entrada: Entrada, hoje: string, agora: Date): Promise<unknown> {
  const leitor = LEITORES[nome]
  if (leitor) return leitor(admin, { userId: ctx.userId, casaId: ctx.casaId }, entrada, hoje)
  if (FERRAMENTAS_DO_QUADRO.has(nome)) return escreverNoQuadro(criarQuadroDoClaude(admin, ctx.conexaoId, ctx.casaId), nome, { userId: ctx.userId, casaId: ctx.casaId }, entrada, hoje, agora)
  const doClaude = { userId: ctx.userId, casaId: ctx.casaId, conexaoId: ctx.conexaoId }
  const repo = criarPedidosRepo(admin, PEDE_O_CLAUDE)
  if (nome in PROPOSTAS) return proporPeloClaude(repo, nome, doClaude, entrada, hoje, agora)
  if (nome === 'ver_pedido') return verPedidoDoClaude(repo, doClaude, entrada, agora)
  if (nome === 'ver_compromissos_criados_pelo_claude') return verCriadosPeloClaude(repo, doClaude, hoje)
  throw new Error(`Ferramenta sem quem atenda: ${nome}`)
}
