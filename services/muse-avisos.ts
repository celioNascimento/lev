import {
  deveApagarAviso,
  montarAvisoParaOMuse,
  pendentesDoMuse,
  planejarCancelamento,
  planejarCriacao,
  planejarEdicao,
  type AvisoGravado,
  type CompromissoDoAviso,
  type MinimoDoCancelado,
  type NovoAviso,
  type PlanoDeAvisos,
} from '@/lib/muse/avisos-adultos'
import { aplicarListaBranca } from '@/lib/muse/lista-branca'
import { MAX_TITULO, type Membro } from '@/lib/quadro/agenda'
import type { Contexto } from './muse-rotas'

// Avisos entre adultos pelo Muse de cada um (docs/passagem-muse-avisos-adultos.md, PR 4).
// O Levia NÃO chama o Muse: guarda um aviso pendente para cada adulto envolvido, e o Muse da pessoa consulta só os dela, com a chave dela.
// Fala com o banco só pela interface AvisosRepo (cliente de SERVIÇO: `muse_avisos` não tem política para o navegador).

export interface AvisosRepo {
  // Todos os avisos deste compromisso (de todos os destinatários), para planejar o que gravar e apagar.
  doCompromisso(compromissoId: string): Promise<AvisoGravado[]>
  // Grava os avisos novos e devolve os ids criados. Repetido (mesma pessoa, compromisso e versão) é ignorado.
  gravar(casaId: string, novos: readonly NovoAviso[], agora: Date): Promise<string[]>
  apagar(ids: readonly string[]): Promise<void>
  // Só os avisos não entregues e ainda válidos da pessoa, naquela casa.
  pendentesDe(userId: string, casaId: string, agora: Date): Promise<AvisoGravado[]>
  // Os compromissos da casa com estes ids (só o que o aviso mostra).
  compromissos(casaId: string, ids: readonly string[]): Promise<Map<string, CompromissoDoAviso>>
  membros(casaId: string): Promise<Membro[]>
  // 'achado' = existe e é desta pessoa nesta casa; 'marcado' = acabou de marcar; 'ja' = já estava entregue.
  marcarEntregue(userId: string, casaId: string, id: string, agora: Date): Promise<'marcado' | 'ja' | 'nao-achado'>
  // Entregues e expirados há mais de 7 dias.
  paraLimpar(agora: Date): Promise<AvisoGravado[]>
}

// ---- gancho de criar, editar e cancelar (usado pelo serviço da agenda) ----

export type EntradaDeCriacao = { casaId: string; compromissoId: string; destinatarios: readonly string[] }
export type EntradaDeEdicao = { casaId: string; compromissoId: string; antes: readonly string[]; depois: readonly string[]; mudou: boolean; minimo: MinimoDoCancelado }
export type EntradaDeCancelamento = { casaId: string; compromissoId: string; minimo: MinimoDoCancelado }
// O cancelamento grava o aviso ANTES de apagar o compromisso (depois, a linha perderia o vínculo). Se a exclusão falhar, `desfazer`
// retira o que foi gravado; se der certo, `confirmar` apaga o que ainda esperava a pessoa.
export type CancelamentoEmCurso = { confirmar(): Promise<void>; desfazer(): Promise<void> }

export interface AvisosDoQuadro {
  criado(e: EntradaDeCriacao): Promise<void>
  editado(e: EntradaDeEdicao): Promise<void>
  cancelando(e: EntradaDeCancelamento): Promise<CancelamentoEmCurso>
}

const SEM_CANCELAMENTO: CancelamentoEmCurso = { confirmar: async () => {}, desfazer: async () => {} }

// O título do mínimo cabe no que a tabela aceita (1 a 80 letras).
export const minimoDoCompromisso = (c: { titulo: string; dia: string; horaInicio: string | null }): MinimoDoCancelado => ({ titulo: c.titulo.slice(0, MAX_TITULO), dia: c.dia, horaInicio: c.horaInicio })

// Falha ao gravar o aviso NUNCA derruba a criação, a edição nem a exclusão: registra só a mensagem (nunca título, dia ou pessoa) e segue.
function registrar(acao: string, e: unknown): void {
  console.error(`Falha ao ${acao} do Muse:`, e instanceof Error ? e.message : 'erro desconhecido')
}

async function aplicar(repo: AvisosRepo, casaId: string, plano: PlanoDeAvisos, agora: Date): Promise<string[]> {
  const ids = plano.criar.length > 0 ? await repo.gravar(casaId, plano.criar, agora) : []
  if (plano.apagar.length > 0) await repo.apagar(plano.apagar)
  return ids
}

export function criarAvisosDoQuadro(repo: AvisosRepo, agora: () => Date = () => new Date()): AvisosDoQuadro {
  return {
    async criado(e) {
      try {
        const plano = planejarCriacao({ compromissoId: e.compromissoId, destinatarios: e.destinatarios, agora: agora() })
        await aplicar(repo, e.casaId, plano, agora())
      } catch (erro) {
        registrar('gravar o aviso de criação', erro)
      }
    },

    async editado(e) {
      try {
        const existentes = await repo.doCompromisso(e.compromissoId)
        const plano = planejarEdicao({ compromissoId: e.compromissoId, antes: e.antes, depois: e.depois, mudou: e.mudou, minimo: e.minimo, existentes, agora: agora() })
        await aplicar(repo, e.casaId, plano, agora())
      } catch (erro) {
        registrar('gravar o aviso de alteração', erro)
      }
    },

    async cancelando(e) {
      try {
        const existentes = await repo.doCompromisso(e.compromissoId)
        const plano = planejarCancelamento({ compromissoId: e.compromissoId, minimo: e.minimo, existentes, agora: agora() })
        const criados = plano.criar.length > 0 ? await repo.gravar(e.casaId, plano.criar, agora()) : []
        return {
          async confirmar() {
            try {
              if (plano.apagar.length > 0) await repo.apagar(plano.apagar)
            } catch (erro) {
              registrar('limpar os avisos do cancelamento', erro)
            }
          },
          async desfazer() {
            try {
              if (criados.length > 0) await repo.apagar(criados)
            } catch (erro) {
              registrar('desfazer o aviso de cancelamento', erro)
            }
          },
        }
      } catch (erro) {
        registrar('gravar o aviso de cancelamento', erro)
        return SEM_CANCELAMENTO
      }
    },
  }
}

// ---- o que o Muse consulta e marca ----

// Só os avisos pendentes da pessoa dona da chave (o `userId` e a casa vêm da chave, nunca do pedido), no formato da lista branca.
export async function lerAvisosDoMuse(repo: AvisosRepo, ctx: Pick<Contexto, 'userId' | 'casaId'>, agora: Date): Promise<Record<string, unknown>[]> {
  const pendentes = pendentesDoMuse(await repo.pendentesDe(ctx.userId, ctx.casaId, agora), ctx.userId, agora)
  if (pendentes.length === 0) return []
  const ids = [...new Set(pendentes.flatMap((a) => (a.compromissoId ? [a.compromissoId] : [])))]
  const [compromissos, membros] = await Promise.all([ids.length > 0 ? repo.compromissos(ctx.casaId, ids) : Promise.resolve(new Map<string, CompromissoDoAviso>()), repo.membros(ctx.casaId)])
  return pendentes.flatMap((a) => {
    const montado = montarAvisoParaOMuse(a, a.compromissoId ? (compromissos.get(a.compromissoId) ?? null) : null, membros)
    return montado ? [aplicarListaBranca('avisos', montado)] : []
  })
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ResultadoDaEntrega = { ok: true } | { ok: false; status: 404 }

// Marca o aviso como entregue. Idempotente (já entregue também dá certo). Aviso de outra pessoa, de outra casa, inexistente ou com id
// malformado: a mesma resposta (404), para não revelar nada.
export async function marcarAvisoEntregue(repo: AvisosRepo, ctx: Pick<Contexto, 'userId' | 'casaId'>, id: string, agora: Date): Promise<ResultadoDaEntrega> {
  if (!ID.test(id)) return { ok: false, status: 404 }
  const r = await repo.marcarEntregue(ctx.userId, ctx.casaId, id, agora)
  return r === 'nao-achado' ? { ok: false, status: 404 } : { ok: true }
}

// Apaga o que já passou da retenção (entregue ou expirado há mais de 7 dias). Roda depois da resposta; erro nunca atrapalha o Muse.
export async function limparAvisosAntigos(repo: AvisosRepo, agora: Date): Promise<number> {
  try {
    const velhos = (await repo.paraLimpar(agora)).filter((a) => deveApagarAviso(a, agora)).map((a) => a.id)
    if (velhos.length > 0) await repo.apagar(velhos)
    return velhos.length
  } catch (e) {
    registrar('limpar os avisos antigos', e)
    return 0
  }
}
