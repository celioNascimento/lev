import type { SupabaseClient } from '@supabase/supabase-js'
import { conferirLancamentos } from '@/lib/financas/conferencia'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from './financas-repo'
import { listarConfigCartao } from './personalizacao-repo'
import type { AvisosCartaoRepo, CasaParaAvisar } from './avisos-cartao'
import type { Envio } from './avisos-compromissos'

// Cliente de SERVIÇO (cron, sem pessoa logada). Para ler UMA casa com as mesmas funções das telas, o cliente de serviço vai
// embrulhado no filtro de espaço (toda leitura ganha "casa_id in (a casa)"): assim nada de outra casa se mistura.
// A conferência olha os últimos 3 meses, o mesmo alcance da tela de Conferência.
const MESES_DA_CONFERENCIA = 3

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const ausente = (e: { code?: string }) => Boolean(e.code && TABELA_AUSENTE.has(e.code))

// Casas em que pelo menos um adulto tem o aviso ligado no celular (as outras nem são lidas). Serve também aos avisos de orçamento.
export async function lerCasasComAviso(db: SupabaseClient, apenasCasaId?: string): Promise<CasaParaAvisar[]> {
  const consulta = db.from('casa_membros').select('casa_id, user_id, papel').limit(5000)
  const [membros, assinaturas] = await Promise.all([apenasCasaId ? consulta.eq('casa_id', apenasCasaId) : consulta, db.from('assinaturas_push').select('user_id').limit(5000)])
  if (membros.error) falha('ler os membros das casas', membros.error)
  if (assinaturas.error) {
    if (ausente(assinaturas.error)) return []
    falha('ler as assinaturas de aviso', assinaturas.error)
  }
  // Só interessa a casa em que algum adulto tem o aviso ligado no celular.
  const comAviso = new Set((assinaturas.data ?? []).map((a) => String(a.user_id)))
  const adultosDe = new Map<string, string[]>()
  for (const m of membros.data ?? []) {
    if (m.papel !== 'adulto') continue
    const casaId = String(m.casa_id)
    adultosDe.set(casaId, [...(adultosDe.get(casaId) ?? []), String(m.user_id)])
  }
  return [...adultosDe]
    .filter(([, adultos]) => adultos.some((u) => comAviso.has(u)))
    .map(([casaId, adultos]) => ({ casaId, adultos }))
}

export function criarAvisosCartaoRepo(
  db: SupabaseClient,
  base: { preferencias: AvisosCartaoRepo['preferencias']; reservar: (envios: Envio[]) => Promise<Envio[]> },
): AvisosCartaoRepo {
  return {
    casas: () => lerCasasComAviso(db),

    async dados(casaId, hoje) {
      const casa = comFiltroDeEspaco(db, [casaId])
      const [cartoes, config, porCartao, faturas, pagas, transacoes] = await Promise.all([
        listarCartoes(casa),
        listarConfigCartao(casa),
        listarConfigCartoes(casa),
        listarFaturasMes(casa),
        listarFaturasPagas(casa),
        listarTransacoes(casa, inicioBusca(deslocarMes(hoje.slice(0, 7), -MESES_DA_CONFERENCIA))),
      ])
      return {
        cartoes: cartoes.flatMap((c) => (c.id ? [{ ...c, id: c.id }] : [])),
        casa: config,
        porCartao,
        faturas,
        pagas,
        transacoes,
        conferencia: conferirLancamentos(transacoes, hoje).length,
      }
    },

    preferencias: base.preferencias,
    reservar: base.reservar,

    async chavesDoUsuario(userId, prefixo) {
      const { data, error } = await db.from('avisos_compromissos_enviados').select('chave').eq('user_id', userId).like('chave', `${prefixo}%`).limit(50)
      if (error) {
        if (ausente(error)) return []
        falha('ler os avisos de cartão já enviados', error)
      }
      return (data ?? []).map((l) => String(l.chave))
    },

    async apagarChaves(userId, chaves) {
      if (chaves.length === 0) return
      const { error } = await db.from('avisos_compromissos_enviados').delete().eq('user_id', userId).in('chave', chaves)
      if (error && !ausente(error)) falha('atualizar os avisos de cartão já enviados', error)
    },
  }
}
