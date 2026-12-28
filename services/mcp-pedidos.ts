import {
  lerSituacaoDoPedido,
  listarCriadosPeloMuse,
  proporAbastecimento,
  proporContaAPagar,
  proporCriarCompromisso,
  proporExcluirCompromisso,
  proporGasto,
  proporKm,
  proporPlano,
  proporServico,
  proporValorDaConta,
  proporVencimento,
  type ContextoDoPedido,
  type PedidosRepo,
  type ResultadoDoPedido,
} from './muse-pedidos'
import { ErroDeUso, type Entrada } from './mcp-leituras'

// Conector do Claude, PR 4: as ferramentas de pedido. Cada uma chama a MESMA regra da rota do Muse (mesmas validações, mesmo
// "pedido igual", mesmos limites de 5 pendentes e 10 por hora), com a conexão no lugar da chave. Nada entra no Levia aqui: só nasce
// um pedido pendente por 24 horas, que o dono da conexão confirma ou recusa em Pedidos para confirmar (mesma tela dos pedidos do Muse).
// A pessoa, a casa e a conexão vêm sempre do login (mcp-acesso.ts), nunca da entrada do Claude.

export type ContextoDoPedidoDoClaude = { userId: string; casaId: string; conexaoId: string }

export const TEXTO_CONFIRMAR_NO_LEVIA = 'Pedido aguardando a confirmação da pessoa no Levia (tela inicial ou Pedidos para confirmar), por 24 horas. Nada foi gravado ainda.'
export const TEXTO_PEDIDO_IGUAL = 'Já existia um pedido igual aguardando confirmação; nada novo foi criado.'
export const TEXTO_LIMITE_DE_PEDIDOS = 'Há pedidos demais aguardando ou criados na última hora. Peça para a pessoa decidir os pendentes no Levia e tente depois.'
export const TEXTO_NAO_ACHEI = 'Não encontrei. O compromisso precisa ter entrado por pedido do Claude (veja ver_compromissos_criados_pelo_claude) e o pedido precisa ser desta conexão.'
export const TEXTO_CONTA_NAO_ACHADA = 'Não encontrei esta conta. Use um id de ver_contas_a_pagar.'

type Proposta = (repo: PedidosRepo, ctx: ContextoDoPedido, e: Entrada, hoje: string, agora: Date) => Promise<ResultadoDoPedido>

// O nome da ferramenta (lib/mcp/ferramentas.ts) e a regra do Muse que ela usa. Os campos de entrada são os mesmos da rota do Muse.
export const PROPOSTAS: Readonly<Record<string, Proposta>> = {
  propor_compromisso: (repo, ctx, e, hoje, agora) => proporCriarCompromisso(repo, ctx, e, hoje, agora),
  propor_compromisso_com_custo: (repo, ctx, e, hoje, agora) => proporPlano(repo, ctx, e, hoje, agora),
  propor_excluir_compromisso: (repo, ctx, e, _hoje, agora) => proporExcluirCompromisso(repo, ctx, e, agora),
  propor_gasto: (repo, ctx, e, hoje, agora) => proporGasto(repo, ctx, e, hoje, agora),
  propor_conta_a_pagar: (repo, ctx, e, hoje, agora) => proporContaAPagar(repo, ctx, e, hoje, agora),
  propor_valor_da_conta: (repo, ctx, e, hoje, agora) => proporValorDaConta(repo, ctx, e, hoje, agora),
  propor_km: (repo, ctx, e, hoje, agora) => proporKm(repo, ctx, e, hoje, agora),
  propor_abastecimento: (repo, ctx, e, hoje, agora) => proporAbastecimento(repo, ctx, e, hoje, agora),
  propor_servico_do_veiculo: (repo, ctx, e, hoje, agora) => proporServico(repo, ctx, e, hoje, agora),
  propor_vencimento_do_veiculo: (repo, ctx, e, _hoje, agora) => proporVencimento(repo, ctx, e, agora),
}

// A conexão faz o papel da chave do Muse no repositório (services/muse-pedidos-repo.ts, PEDE_O_CLAUDE).
const contexto = (ctx: ContextoDoPedidoDoClaude): ContextoDoPedido => ({ chaveId: ctx.conexaoId, userId: ctx.userId, casaId: ctx.casaId })

// Erro de uso volta como texto para o Claude corrigir (o detalhe é fixo, das regras do Muse, sem dado de ninguém).
function resposta(r: ResultadoDoPedido, nome: string): Record<string, unknown> {
  if (r.ok) return { pedido: r.pedido, situacao: r.criado ? TEXTO_CONFIRMAR_NO_LEVIA : `${TEXTO_PEDIDO_IGUAL} ${TEXTO_CONFIRMAR_NO_LEVIA}` }
  if (r.erro === 'limite-de-pedidos') throw new ErroDeUso(TEXTO_LIMITE_DE_PEDIDOS)
  if (r.erro === 'nao-encontrado') throw new ErroDeUso(nome === 'propor_valor_da_conta' ? TEXTO_CONTA_NAO_ACHADA : TEXTO_NAO_ACHEI)
  throw new ErroDeUso(r.detalhe ?? 'Pedido inválido. Confira os campos.')
}

export async function proporPeloClaude(repo: PedidosRepo, nome: string, ctx: ContextoDoPedidoDoClaude, e: Entrada, hoje: string, agora: Date): Promise<Record<string, unknown>> {
  const proposta = PROPOSTAS[nome]
  if (!proposta) throw new Error(`Ferramenta de pedido desconhecida: ${nome}`)
  return resposta(await proposta(repo, contexto(ctx), e, hoje, agora), nome)
}

// ver_pedido: só os pedidos desta conexão. Outro id, de outra conexão ou do Muse, responde "não encontrei".
export async function verPedidoDoClaude(repo: PedidosRepo, ctx: ContextoDoPedidoDoClaude, e: Entrada, agora: Date): Promise<Record<string, unknown>> {
  const r = await lerSituacaoDoPedido(repo, contexto(ctx), e.id, agora)
  if (!r.ok) throw new ErroDeUso('Não encontrei este pedido nesta conexão.')
  return r.pedido
}

// ver_compromissos_criados_pelo_claude: compromissos futuros da casa com origem "claude" (só estes podem ser excluídos por pedido dele).
export const verCriadosPeloClaude = (repo: PedidosRepo, ctx: ContextoDoPedidoDoClaude, hoje: string): Promise<Record<string, unknown>[]> => listarCriadosPeloMuse(repo, contexto(ctx), hoje)

export const FERRAMENTAS_DE_PEDIDO: ReadonlySet<string> = new Set([...Object.keys(PROPOSTAS), 'ver_pedido', 'ver_compromissos_criados_pelo_claude'])
