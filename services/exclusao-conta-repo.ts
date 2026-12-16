import type { SupabaseClient } from '@supabase/supabase-js'
import { MARCA_DO_ACEITE } from '@/lib/legal/aceite'
import { MARCA_DA_EXCLUSAO, destinoDaFamilia, type MembroDaFamilia } from '@/lib/privacidade/exclusao'
import type { ExclusaoRepo, PedidoDeExclusao } from './exclusao-conta'
import type { ExecutorRepo, PedidoVencido } from './exclusao-conta-executar'

// Tudo aqui usa o cliente de SERVIÇO: a tabela `exclusoes_conta` não tem política para o navegador, a marca na conta só a chave de
// serviço altera e a função do banco só roda com ela. Quem chama confere o login antes e passa o id da SESSÃO (nunca o do pedido).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

async function casasDa(db: SupabaseClient, userId: string, tipo: 'familia' | 'pessoal'): Promise<string[]> {
  const { data: membros, error } = await db.from('casa_membros').select('casa_id').eq('user_id', userId)
  if (error) falha('ler as casas', error)
  const ids = (membros ?? []).map((m) => m.casa_id as string)
  if (ids.length === 0) return []
  const { data, error: e2 } = await db.from('casas').select('id').in('id', ids).eq('tipo', tipo).order('id')
  if (e2) falha('ler as casas', e2)
  return (data ?? []).map((c) => c.id as string)
}

async function membrosDaCasa(db: SupabaseClient, casaId: string): Promise<MembroDaFamilia[]> {
  const { data, error } = await db.from('casa_membros').select('user_id, papel, criado_em, dormente').eq('casa_id', casaId)
  if (error) falha('ler os membros da família', error)
  const linhas = (data ?? []) as { user_id: string; papel: string; criado_em: string; dormente: boolean | null }[]
  const { data: perfis, error: e2 } = await db.from('perfis_pessoa').select('user_id, nome').in('user_id', linhas.map((l) => l.user_id))
  if (e2) falha('ler os nomes', e2)
  const nomes = new Map(((perfis ?? []) as { user_id: string; nome: string }[]).map((p) => [p.user_id, p.nome]))
  const papel = (v: string): MembroDaFamilia['papel'] => (v === 'filho' || v === 'quadro' ? v : 'adulto')
  return linhas.map((l) => ({ userId: l.user_id, papel: papel(l.papel), criadoEm: l.criado_em, nome: nomes.get(l.user_id) ?? null, dormente: l.dormente === true }))
}

async function conexoesDas(db: SupabaseClient, casaIds: string[], colunas: string): Promise<Record<string, unknown>[]> {
  if (casaIds.length === 0) return []
  const { data, error } = await db.from('conexoes_bancarias').select(colunas).in('casa_id', casaIds)
  if (error) falha('ler as conexões', error)
  return (data ?? []) as unknown as Record<string, unknown>[]
}

export function criarExclusaoRepo(db: SupabaseClient): ExclusaoRepo & ExecutorRepo {
  async function marcarConta(userId: string, valor: string | null) {
    const { error } = await db.auth.admin.updateUserById(userId, { app_metadata: { [MARCA_DA_EXCLUSAO]: valor } })
    if (error) falha('marcar a conta', error)
  }

  async function voltarALer(ids: string[]) {
    if (ids.length === 0) return
    const { error } = await db.from('conexoes_bancarias').update({ leitura_pausada_em: null }).in('id', ids)
    if (error) falha('voltar a ler os bancos', error)
  }

  return {
    async papel(userId) {
      const { data, error } = await db.from('casa_membros').select('papel').eq('user_id', userId)
      if (error) falha('ler o papel', error)
      const papeis = (data ?? []).map((m) => m.papel as string)
      if (papeis.includes('quadro')) return 'quadro'
      if (papeis.includes('filho')) return 'filho'
      return papeis.includes('adulto') ? 'adulto' : null
    },
    async membrosDaFamilia(userId) {
      const [familia] = await casasDa(db, userId, 'familia')
      return familia ? membrosDaCasa(db, familia) : []
    },
    async bancosAutorizadosNaFamilia(userId) {
      const ids = (await conexoesDas(db, await casasDa(db, userId, 'familia'), 'id')).map((c) => c.id as string)
      if (ids.length === 0) return 0
      const { count, error } = await db.from('consentimentos').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('tipo', 'open_finance').is('revogado_em', null).in('conexao_id', ids)
      if (error) falha('contar as autorizações', error)
      return count ?? 0
    },
    async pedidoAtivo(userId): Promise<PedidoDeExclusao | null> {
      const { data, error } = await db.from('exclusoes_conta').select('id, executar_em, desconectar_bancos').eq('user_id', userId).is('cancelada_em', null).is('concluida_em', null).maybeSingle()
      if (error) falha('ler o pedido de exclusão', error)
      return data ? { id: data.id as string, executarEm: data.executar_em as string, desconectarBancos: data.desconectar_bancos === true } : null
    },
    async agendar(userId, dados) {
      const { data, error } = await db.from('exclusoes_conta').insert({ user_id: userId, executar_em: dados.executarEm, desconectar_bancos: dados.desconectarBancos }).select('id').single()
      if (error) falha('registrar o pedido de exclusão', error)
      const pedidoId = data.id as string
      let pausadas: string[] = []
      try {
        // A conta fica suspensa: sem leitura dos bancos do Meu (os que já estavam pausados continuam como estavam).
        const conexoes = await conexoesDas(db, await casasDa(db, userId, 'pessoal'), 'id, leitura_pausada_em')
        pausadas = conexoes.filter((c) => c.leitura_pausada_em == null).map((c) => c.id as string)
        if (pausadas.length > 0) {
          const { error: e1 } = await db.from('conexoes_bancarias').update({ leitura_pausada_em: new Date().toISOString() }).in('id', pausadas)
          if (e1) falha('pausar a leitura dos bancos', e1)
          const { error: e2 } = await db.from('exclusoes_conta').update({ conexoes_pausadas: pausadas }).eq('id', pedidoId)
          if (e2) falha('anotar os bancos pausados', e2)
        }
        await marcarConta(userId, dados.executarEm)
      } catch (e) {
        // Desfaz o que deu para fazer: o pedido não pode ficar valendo sem a conta suspensa.
        await voltarALer(pausadas).catch(() => undefined)
        await db.from('exclusoes_conta').update({ cancelada_em: new Date().toISOString() }).eq('id', pedidoId)
        throw e
      }
    },
    async cancelar(userId) {
      const { data, error } = await db.from('exclusoes_conta').select('id, conexoes_pausadas').eq('user_id', userId).is('cancelada_em', null).is('concluida_em', null).maybeSingle()
      if (error) falha('ler o pedido de exclusão', error)
      if (data) {
        const { error: e1 } = await db.from('exclusoes_conta').update({ cancelada_em: new Date().toISOString() }).eq('id', data.id)
        if (e1) falha('cancelar o pedido', e1)
        await voltarALer((data.conexoes_pausadas ?? []) as string[])
      }
      await marcarConta(userId, null)
    },

    async vencidas(agora): Promise<PedidoVencido[]> {
      const { data, error } = await db.from('exclusoes_conta').select('id, user_id, desconectar_bancos, itens_pluggy').is('cancelada_em', null).is('concluida_em', null).lte('executar_em', agora.toISOString()).not('user_id', 'is', null).order('executar_em').limit(50)
      if (error) falha('ler as exclusões vencidas', error)
      return ((data ?? []) as { id: string; user_id: string; desconectar_bancos: boolean; itens_pluggy: string[] | null }[]).map((l) => ({
        id: l.id,
        userId: l.user_id,
        desconectarBancos: l.desconectar_bancos === true,
        itensPluggy: l.itens_pluggy ?? [],
      }))
    },
    async itensPluggyDoMeu(userId) {
      return (await conexoesDas(db, await casasDa(db, userId, 'pessoal'), 'pluggy_item_id')).map((c) => c.pluggy_item_id as string)
    },
    async herdeirosPrevistos(userId) {
      const herdeiros: string[] = []
      for (const casa of await casasDa(db, userId, 'familia')) {
        const destino = destinoDaFamilia(userId, await membrosDaCasa(db, casa))
        if (destino.tipo === 'passa_ao_filho') herdeiros.push(destino.herdeiroId)
      }
      return herdeiros
    },
    async guardarItensPluggy(pedidoId, itens) {
      const { error } = await db.from('exclusoes_conta').update({ itens_pluggy: itens }).eq('id', pedidoId)
      if (error) falha('anotar os itens do Pluggy', error)
    },
    async limparAceite(userId) {
      const { error } = await db.auth.admin.updateUserById(userId, { app_metadata: { [MARCA_DO_ACEITE]: null } })
      if (error) falha('limpar o aceite', error)
    },
    async executarNoBanco(userId, desconectarBancos) {
      const { data, error } = await db.rpc('excluir_conta_executar', { p_user: userId, p_desconectar_bancos: desconectarBancos })
      if (error) falha('executar a exclusão no banco', error)
      const r = (data ?? {}) as { familias_apagadas?: number; itens_pluggy?: string[]; dormentes_apagados?: string[] }
      return { familiasApagadas: r.familias_apagadas ?? 0, itensPluggy: r.itens_pluggy ?? [], dormentesApagados: r.dormentes_apagados ?? [] }
    },
    async apagarConta(userId) {
      const { error } = await db.auth.admin.deleteUser(userId)
      // Já apagada (repetição depois de uma falha no meio): não é erro.
      if (error && (error as { status?: number }).status !== 404 && (error as { code?: string }).code !== 'user_not_found') falha('apagar a conta', error)
    },
    async concluir(pedidoId, itensPendentes) {
      const { error } = await db.from('exclusoes_conta').update({ concluida_em: new Date().toISOString(), itens_pluggy: itensPendentes }).eq('id', pedidoId)
      if (error) falha('concluir a exclusão', error)
    },
  }
}
