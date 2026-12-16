import type { SupabaseClient } from '@supabase/supabase-js'
import { cadastroAberto } from '@/lib/familia/chave'
import type { Cifrado } from '@/lib/familia/ficha-cripto'
import type { FichaAberta, Turno } from '@/lib/familia/ficha-filho'
import type { AbertaGravada, FichaRepo } from './familia-ficha'
import { contextoGestaoDaPessoa, criarGestaoRepo } from './familia-gestao-repo'
import { compromissosDoFilho } from './quadro-repo'

// Tudo aqui usa o cliente de SERVIÇO depois de o contexto confirmar, pelo login, a família e o papel de quem pede.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarFichaRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): FichaRepo {
  const gestao = criarGestaoRepo(usuarioDb, servicoDb, usuarioId)
  return {
    aberto: () => cadastroAberto(),
    contexto: () => contextoGestaoDaPessoa(usuarioDb, usuarioId),
    membros: (casaId) => gestao.membros(casaId),
    async lerAberta(filhoId): Promise<AbertaGravada | null> {
      const { data, error } = await servicoDb.from('filho_fichas').select('apelido, nascimento, escola, serie, turno, professor, contato_escola, saude_liberada, compromissos_liberados').eq('user_id', filhoId).maybeSingle()
      if (error) falha('ler a ficha', error)
      if (!data) return null
      const l = data as Record<string, unknown>
      const t = (k: string) => (typeof l[k] === 'string' ? (l[k] as string) : null)
      return { apelido: t('apelido'), nascimento: t('nascimento'), escola: t('escola'), serie: t('serie'), turno: t('turno') as Turno | null, professor: t('professor'), contatoEscola: t('contato_escola'), saudeLiberada: l.saude_liberada === true, compromissosLiberados: l.compromissos_liberados === true }
    },
    async gravarAberta(casaId, filhoId, a: FichaAberta, liberacoes, porQuem) {
      const { error } = await servicoDb.from('filho_fichas').upsert({
        user_id: filhoId, casa_id: casaId, apelido: a.apelido, nascimento: a.nascimento, escola: a.escola, serie: a.serie, turno: a.turno,
        professor: a.professor, contato_escola: a.contatoEscola, saude_liberada: liberacoes.saudeLiberada, compromissos_liberados: liberacoes.compromissosLiberados, atualizada_em: new Date().toISOString(), atualizada_por: porQuem,
      }, { onConflict: 'user_id' })
      if (error) falha('gravar a ficha', error)
    },
    compromissosDoFilho: (casaId, filhoId) => compromissosDoFilho(servicoDb, casaId, filhoId),
    async lerSensivel(filhoId): Promise<Cifrado | null> {
      const { data, error } = await servicoDb.from('filho_fichas_sensivel').select('versao_chave, cifrado').eq('user_id', filhoId).maybeSingle()
      if (error) falha('ler a parte protegida da ficha', error)
      return data ? { versao: Number((data as { versao_chave: number }).versao_chave), texto: String((data as { cifrado: string }).cifrado) } : null
    },
    async gravarSensivel(casaId, filhoId, c) {
      const { error } = await servicoDb.from('filho_fichas_sensivel').upsert({ user_id: filhoId, casa_id: casaId, versao_chave: c.versao, cifrado: c.texto, atualizada_em: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) falha('gravar a parte protegida da ficha', error)
    },
  }
}
