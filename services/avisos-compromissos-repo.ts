import type { SupabaseClient } from '@supabase/supabase-js'
import type { Compromisso, Convite, Membro, Resposta } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { CompromissoParaAvisar, PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { COLUNAS_COMPROMISSO, compromissoDaLinha } from './quadro-repo'
import { DIAS_DE_GUARDA_DAS_CHAVES_DE_CARTAO, PREFIXO_DAS_CHAVES_DE_CARTAO } from '@/lib/financas/avisos-cartao'
import { DIAS_DE_GUARDA_DAS_CHAVES_DE_MANUTENCAO, PREFIXO_DAS_CHAVES_DE_MANUTENCAO } from '@/lib/veiculos/avisos-manutencao'
import { somarDias } from '@/lib/quadro/agenda'
import { DIAS_DE_GUARDA_DOS_ENVIOS, type AvisosCompromissosRepo, type Envio } from './avisos-compromissos'

// Cliente de SERVIÇO (cron, sem pessoa logada). As tabelas de envio não têm permissão para nenhum cliente do navegador.
// Sem as migrations (tabela ausente), as leituras devolvem vazio e o aviso simplesmente não sai; nada quebra.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const ausente = (e: { code?: string }) => Boolean(e.code && TABELA_AUSENTE.has(e.code))
const papelDe = (p: unknown): PapelQuadro => (p === 'filho' || p === 'quadro' ? p : 'adulto')

export function criarAvisosCompromissosRepo(db: SupabaseClient): AvisosCompromissosRepo {
  return {
    async compromissos(de, ate) {
      const { data: casas, error } = await db.from('casas').select('id').eq('tipo', 'familia').limit(5000)
      if (error) falha('ler as casas', error)
      const casaIds = (casas ?? []).map((c) => String(c.id))
      if (casaIds.length === 0) return []

      const c = await db
        .from('quadro_compromissos')
        .select(`casa_id, ${COLUNAS_COMPROMISSO}`)
        .in('casa_id', casaIds)
        .lte('dia', ate)
        .or(`repete.neq.nao,dia.gte.${de}`)
        .limit(5000)
      if (c.error) {
        if (ausente(c.error)) return []
        falha('ler os compromissos', c.error)
      }
      const linhas = (c.data ?? []) as unknown as Record<string, unknown>[]
      if (linhas.length === 0) return []

      const [convitesLidos, membrosLidos, filhosLidos] = await Promise.all([
        db.from('quadro_convites').select('casa_id, compromisso_id, user_id, resposta, recado').in('casa_id', casaIds).limit(50000),
        db.from('casa_membros').select('casa_id, user_id, papel').in('casa_id', casaIds).limit(5000),
        db.from('quadro_compromisso_filhos').select('compromisso_id, filho_id').in('casa_id', casaIds).limit(50000),
      ])
      if (convitesLidos.error) falha('ler os convites', convitesLidos.error)
      if (membrosLidos.error) falha('ler os membros', membrosLidos.error)
      // Banco sem a tabela ainda: ninguém tem filhos. Só a ligação (compromisso e filho) é lida; o nome da criança nunca entra no aviso.
      if (filhosLidos.error && !ausente(filhosLidos.error)) falha('ler os filhos dos compromissos', filhosLidos.error)
      const filhosDe = new Map<string, string[]>()
      for (const l of filhosLidos.error ? [] : filhosLidos.data ?? []) {
        const k = String(l.compromisso_id)
        filhosDe.set(k, [...(filhosDe.get(k) ?? []), String(l.filho_id)])
      }

      const convitesDe = new Map<string, Convite[]>()
      for (const l of convitesLidos.data ?? []) {
        const k = String(l.compromisso_id)
        convitesDe.set(k, [...(convitesDe.get(k) ?? []), { compromissoId: k, userId: String(l.user_id), resposta: (l.resposta ?? null) as Resposta | null, recado: null }])
      }
      const membrosDe = new Map<string, Membro[]>()
      for (const m of membrosLidos.data ?? []) {
        const k = String(m.casa_id)
        membrosDe.set(k, [...(membrosDe.get(k) ?? []), { userId: String(m.user_id), nome: null, papel: papelDe(m.papel) }])
      }
      return linhas.map<CompromissoParaAvisar>((l) => {
        const base: Compromisso = compromissoDaLinha(l)
        const compromisso: Compromisso = filhosDe.has(base.id) ? { ...base, filhos: filhosDe.get(base.id) } : base
        return { compromisso, convites: convitesDe.get(compromisso.id) ?? [], membros: membrosDe.get(String(l.casa_id)) ?? [] }
      })
    },

    async preferencias() {
      const { data, error } = await db.from('avisos_preferencias').select('*').limit(5000)
      if (error) {
        if (ausente(error)) return new Map()
        falha('ler as preferências de aviso', error)
      }
      return new Map((data ?? []).map((p) => [String(p.user_id), { contas: p.contas !== false, compromissos: p.compromissos !== false, casa: p.casa !== false, cartao: p.cartao !== false, resumo: p.resumo !== false, valores: p.mostrar_valores !== false } as PreferenciasDeAviso]))
    },

    async reservar(envios: Envio[]) {
      if (envios.length === 0) return []
      // ignoreDuplicates: o que já estava gravado não volta na resposta, então só o que era novo é avisado.
      const { data, error } = await db
        .from('avisos_compromissos_enviados')
        .upsert(envios.map((e) => ({ user_id: e.userId, chave: e.chave })), { onConflict: 'user_id,chave', ignoreDuplicates: true })
        .select('user_id, chave')
      if (error) {
        // Sem a tabela não dá para garantir "uma vez só": melhor não avisar do que avisar repetido a cada 5 minutos.
        if (ausente(error)) return []
        falha('registrar os avisos enviados', error)
      }
      return (data ?? []).map((r) => ({ userId: String(r.user_id), chave: String(r.chave) }))
    },

    async apagarEnviosAntes(dia) {
      // As chaves de cartão ("uma vez por fatura") ficam guardadas por mais tempo que as outras: só saem depois de DIAS_DE_GUARDA_DAS_CHAVES_DE_CARTAO.
      const { error } = await db.from('avisos_compromissos_enviados').delete().lt('enviado_em', `${dia}T00:00:00Z`).not('chave', 'like', `${PREFIXO_DAS_CHAVES_DE_CARTAO}%`).not('chave', 'like', `${PREFIXO_DAS_CHAVES_DE_MANUTENCAO}%`)
      if (error && !ausente(error)) falha('limpar os avisos antigos', error)
      const limiteDoCartao = somarDias(dia, DIAS_DE_GUARDA_DOS_ENVIOS - DIAS_DE_GUARDA_DAS_CHAVES_DE_CARTAO)
      const cartao = await db.from('avisos_compromissos_enviados').delete().lt('enviado_em', `${limiteDoCartao}T00:00:00Z`).like('chave', `${PREFIXO_DAS_CHAVES_DE_CARTAO}%`)
      if (cartao.error && !ausente(cartao.error)) falha('limpar os avisos de cartão antigos', cartao.error)
      // As chaves de manutenção ("perto" e "atrasada" uma vez por ciclo) ficam ainda mais: DIAS_DE_GUARDA_DAS_CHAVES_DE_MANUTENCAO.
      const limiteDaManutencao = somarDias(dia, DIAS_DE_GUARDA_DOS_ENVIOS - DIAS_DE_GUARDA_DAS_CHAVES_DE_MANUTENCAO)
      const manutencao = await db.from('avisos_compromissos_enviados').delete().lt('enviado_em', `${limiteDaManutencao}T00:00:00Z`).like('chave', `${PREFIXO_DAS_CHAVES_DE_MANUTENCAO}%`)
      if (manutencao.error && !ausente(manutencao.error)) falha('limpar os avisos de manutenção antigos', manutencao.error)
    },
  }
}
