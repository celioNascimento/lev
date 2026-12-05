import type { SupabaseClient } from '@supabase/supabase-js'
import { cadastroAberto } from '@/lib/familia/chave'
import type { DataDaFamilia } from '@/lib/familia/datas'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import type { DatasGestaoRepo, MinhaDataRepo } from './datas-familia'
import { contextoGestaoDaPessoa, criarGestaoRepo } from './familia-gestao-repo'
import { papelDaPessoa } from './papel-repo'

// Leituras e conferências de contexto usam o cliente do USUÁRIO (RLS). As gravações usam o de SERVIÇO, só depois de o
// service conferir, pelo login, quem pede (a própria pessoa, ou um adulto autorizado a gerir a família).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const COLUNA_AUSENTE = '42703'
const FUNCAO_AUSENTE = new Set(['42883', 'PGRST202'])

function dataDe(dia: unknown, mes: unknown, ano: unknown): DataDaFamilia | null {
  if (dia === null || dia === undefined || mes === null || mes === undefined) return null
  return { dia: Number(dia), mes: Number(mes), ano: ano === null || ano === undefined ? null : Number(ano) }
}

const colunasDaData = (d: DataDaFamilia | null) => ({ nasc_dia: d?.dia ?? null, nasc_mes: d?.mes ?? null, nasc_ano: d?.ano ?? null })

async function gravarNoPerfil(servicoDb: SupabaseClient, userId: string, data: DataDaFamilia | null): Promise<boolean> {
  const { data: linhas, error } = await servicoDb.from('perfis_pessoa').update({ ...colunasDaData(data), atualizado_em: new Date().toISOString() }).eq('user_id', userId).select('user_id')
  if (error) falha('salvar a data', error)
  return (linhas ?? []).length > 0
}

export function criarMinhaDataRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): MinhaDataRepo & { ler(): Promise<DataDaFamilia | null> } {
  return {
    papel: () => papelDaPessoa(usuarioDb, usuarioId),
    gravar: (data) => gravarNoPerfil(servicoDb, usuarioId, data),
    // Só a própria linha (RLS). Sem as colunas (migration não aplicada) ou sem perfil: sem data.
    async ler() {
      const { data, error } = await usuarioDb.from('perfis_pessoa').select('nasc_dia, nasc_mes, nasc_ano').eq('user_id', usuarioId).maybeSingle()
      if (error) {
        if (error.code === COLUNA_AUSENTE || (error.code && TABELA_AUSENTE.has(error.code))) return null
        falha('ler o aniversário', error)
      }
      return data ? dataDe(data.nasc_dia, data.nasc_mes, data.nasc_ano) : null
    },
  }
}

export function criarDatasGestaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): DatasGestaoRepo {
  const gestao = criarGestaoRepo(usuarioDb, servicoDb, usuarioId)
  return {
    aberto: () => cadastroAberto(),
    contexto: () => contextoGestaoDaPessoa(usuarioDb, usuarioId),
    membros: (casaId) => gestao.membros(casaId),
    gravarDataDaPessoa: (userId, data) => gravarNoPerfil(servicoDb, userId, data),
    async gravarCasamento(casaId, ator, data) {
      if (data === null) {
        const { error } = await servicoDb.from('casa_datas').delete().eq('casa_id', casaId).eq('tipo', 'casamento')
        if (error) falha('tirar o aniversário de casamento', error)
        return
      }
      const { error } = await servicoDb.from('casa_datas').upsert({ casa_id: casaId, tipo: 'casamento', dia: data.dia, mes: data.mes, ano: data.ano, atualizado_por: ator, atualizado_em: new Date().toISOString() }, { onConflict: 'casa_id,tipo' })
      if (error) falha('salvar o aniversário de casamento', error)
    },
    // A função do banco só responde a quem é da casa; o ano só vem para adulto.
    async datasDosMembros(casaId) {
      const { data, error } = await usuarioDb.rpc('datas_da_familia', { p_casa: casaId })
      if (error) {
        if (error.code && (FUNCAO_AUSENTE.has(error.code) || TABELA_AUSENTE.has(error.code))) return {}
        falha('ler os aniversários da família', error)
      }
      const mapa: Record<string, DataDaFamilia> = {}
      for (const l of (data ?? []) as Record<string, unknown>[]) {
        const d = dataDe(l.nasc_dia, l.nasc_mes, l.nasc_ano)
        if (d) mapa[String(l.user_id)] = d
      }
      return mapa
    },
    async casamento(casaId) {
      const { data, error } = await usuarioDb.from('casa_datas').select('dia, mes, ano').eq('casa_id', casaId).eq('tipo', 'casamento').maybeSingle()
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return null
        falha('ler o aniversário de casamento', error)
      }
      return data ? dataDe(data.dia, data.mes, data.ano) : null
    },
  }
}
