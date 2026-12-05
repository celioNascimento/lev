import type { SupabaseClient } from '@supabase/supabase-js'
import type { CasaParaAvisar, PessoaDaCasa } from '@/lib/familia/aviso-aniversarios'
import { validarData, type DataDaFamilia } from '@/lib/familia/datas'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import type { AniversariosAvisosRepo } from './aniversarios-avisos'

const COLUNA_AUSENTE = '42703'
const dataDe = (dia: unknown, mes: unknown, ano: unknown): DataDaFamilia | null => {
  if (typeof dia !== 'number' || typeof mes !== 'number') return null
  const r = validarData({ dia, mes, ano: typeof ano === 'number' ? ano : undefined }, '9999-12-31')
  return r.ok ? r.data : null
}

// Cliente de SERVIÇO (cron). Só casas de família; sem a migration das datas, devolve vazio em vez de falhar.
export function criarAniversariosAvisosRepo(db: SupabaseClient): AniversariosAvisosRepo {
  return {
    async casas() {
      const { data: casas, error } = await db.from('casas').select('id').eq('tipo', 'familia')
      if (error) throw new Error(`Falha ao ler as casas: ${error.message}`)
      const ids = (casas ?? []).map((c) => String(c.id))
      if (ids.length === 0) return []
      const { data: membros, error: e2 } = await db.from('casa_membros').select('casa_id, user_id, papel').in('casa_id', ids)
      if (e2) throw new Error(`Falha ao ler os membros: ${e2.message}`)
      const userIds = [...new Set((membros ?? []).map((m) => String(m.user_id)))]
      const { data: perfis, error: e3 } = await db.from('perfis_pessoa').select('user_id, nome, nasc_dia, nasc_mes, nasc_ano').in('user_id', userIds)
      if (e3) {
        if (e3.code && (e3.code === COLUNA_AUSENTE || TABELA_AUSENTE.has(e3.code))) return []
        throw new Error(`Falha ao ler os aniversários: ${e3.message}`)
      }
      const { data: casamentos, error: e4 } = await db.from('casa_datas').select('casa_id, dia, mes, ano').eq('tipo', 'casamento').in('casa_id', ids)
      if (e4 && !(e4.code && TABELA_AUSENTE.has(e4.code))) throw new Error(`Falha ao ler os casamentos: ${e4.message}`)
      const perfilDe = new Map((perfis ?? []).map((p) => [String(p.user_id), p]))
      const casamentoDe = new Map((casamentos ?? []).map((c) => [String(c.casa_id), dataDe(c.dia, c.mes, c.ano)]))
      return ids.map<CasaParaAvisar>((casaId) => ({
        casaId,
        casamento: casamentoDe.get(casaId) ?? null,
        pessoas: (membros ?? [])
          .filter((m) => String(m.casa_id) === casaId && (m.papel === 'adulto' || m.papel === 'filho' || m.papel === 'quadro'))
          .map<PessoaDaCasa>((m) => {
            const p = perfilDe.get(String(m.user_id))
            return { userId: String(m.user_id), nome: p ? ((p.nome as string | null) ?? null) : null, papel: m.papel as PessoaDaCasa['papel'], data: p ? dataDe(p.nasc_dia, p.nasc_mes, p.nasc_ano) : null }
          }),
      }))
    },
  }
}
