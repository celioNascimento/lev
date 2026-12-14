import type { SupabaseClient } from '@supabase/supabase-js'
import type { LeituraGuardada, LeituraRepo } from './muse-leitura'

// Cliente de SERVIÇO: `muse_leituras` não tem política para o navegador. Quem chama já conferiu a chave (gravar) ou a sessão do adulto (ler).
export function criarLeituraRepo(admin: SupabaseClient): LeituraRepo {
  return {
    async gravar(l) {
      const { error } = await admin
        .from('muse_leituras')
        .upsert({ user_id: l.userId, casa_id: l.casaId, chave_id: l.chaveId, achados: l.achados, enviada_em: l.enviadaEm.toISOString(), expira_em: l.expiraEm.toISOString() }, { onConflict: 'user_id' })
      if (error) throw new Error('Falha ao gravar a leitura do Muse')
    },
    async ler(userId, agora): Promise<LeituraGuardada | null> {
      const { data, error } = await admin.from('muse_leituras').select('achados, enviada_em, expira_em').eq('user_id', userId).maybeSingle()
      if (error) throw new Error('Falha ao ler a leitura do Muse')
      if (!data) return null
      if (new Date(data.expira_em as string) <= agora) {
        // Vencida: apaga (retenção de 7 dias) e não mostra.
        await admin.from('muse_leituras').delete().eq('user_id', userId)
        return null
      }
      return { achados: data.achados as never, enviadaEm: data.enviada_em as string, expiraEm: data.expira_em as string }
    },
  }
}
