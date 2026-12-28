import type { SupabaseClient } from '@supabase/supabase-js'
import type { ContaComCasa } from '@/lib/financas/contas-a-pagar-push'
import { comValoresDoMes, type PagamentoConta } from '@/lib/financas/contas-a-pagar'
import { COLUNAS, listarValoresDoMes, paraConta, paraPagamento, TABELA_AUSENTE } from './contas-a-pagar-repo'
import type { Assinatura, AssinaturasRepo, AvisosRepo } from './push'

// Tudo aqui usa o cliente de SERVIÇO (ignora RLS), porque o cron não tem pessoa logada e as assinaturas
// (endereço e chaves do celular) não podem ser lidas por nenhum cliente do navegador.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarAvisosRepo(db: SupabaseClient): AvisosRepo {
  return {
    async contas(): Promise<ContaComCasa[]> {
      const [{ data, error }, valores] = await Promise.all([db.from('contas_a_pagar').select(COLUNAS).limit(5000), listarValoresDoMes(db)])
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler as contas a pagar', error)
      }
      // O aviso mostra o valor do mês, se a pessoa ajustou aquele mês.
      return comValoresDoMes((data ?? []).map(paraConta), valores)
    },

    async pagamentos(): Promise<PagamentoConta[]> {
      const { data, error } = await db.from('pagamentos_conta').select('conta_id, competencia, valor_real, pago_em, forma, transacao_id').limit(20000)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler os pagamentos das contas', error)
      }
      return (data ?? []).map(paraPagamento)
    },

    async membros() {
      const { data, error } = await db.from('casa_membros').select('casa_id, user_id, papel').limit(5000)
      if (error) falha('ler os membros das casas', error)
      return (data ?? []).map((m) => ({ userId: String(m.user_id), casaId: String(m.casa_id), papel: m.papel === 'filho' || m.papel === 'quadro' ? (m.papel as 'filho' | 'quadro') : m.papel === 'adulto' ? ('adulto' as const) : undefined }))
    },

    async assinaturas(): Promise<Assinatura[]> {
      const { data, error } = await db.from('assinaturas_push').select('id, user_id, endpoint, p256dh, auth').limit(5000)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler as assinaturas de aviso', error)
      }
      return (data ?? []).map((a) => ({ id: String(a.id), userId: String(a.user_id), endpoint: String(a.endpoint), p256dh: String(a.p256dh), auth: String(a.auth) }))
    },

    async removerAssinaturas(ids) {
      if (ids.length === 0) return
      const { error } = await db.from('assinaturas_push').delete().in('id', ids)
      if (error) falha('remover assinaturas vencidas', error)
    },
  }
}

export function criarAssinaturasRepo(db: SupabaseClient): AssinaturasRepo {
  return {
    // O mesmo navegador só tem um endereço: se outra pessoa entrar nele, o aviso passa a ser dela.
    async guardar(userId, a) {
      const { error } = await db.from('assinaturas_push').upsert({ user_id: userId, endpoint: a.endpoint, p256dh: a.p256dh, auth: a.auth }, { onConflict: 'endpoint' })
      if (error) falha('ligar o aviso', error)
    },

    // Só apaga a assinatura da própria pessoa.
    async remover(userId, endpoint) {
      const { error } = await db.from('assinaturas_push').delete().eq('user_id', userId).eq('endpoint', endpoint)
      if (error) falha('desligar o aviso', error)
    },
  }
}
