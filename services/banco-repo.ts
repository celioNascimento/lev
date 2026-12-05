import type { SupabaseClient } from '@supabase/supabase-js'
import { casaDaFamilia } from '@/lib/espaco/espaco'
import { listarCasas } from './casas-repo'

// Acesso ao banco (Supabase) para a sincronização. Só consultas; nenhuma regra de negócio.
// Usa o cliente de SERVIÇO (ignora RLS), por isso só roda no servidor.

export type Linha = Record<string, unknown>

export type DadosConexao = {
  pluggyItemId: string
  apelido: string
  status: string | null
  autorizacaoExpiraEm: string | null
}

export interface BancoRepo {
  // Conexões já guardadas (as conectadas pelo app e as das variáveis da Vercel que já foram lidas) e se já tiveram uma leitura.
  listarConexoes(): Promise<{ itemId: string; lida: boolean }[]>
  // Item IDs com a leitura pausada (a pessoa retirou o consentimento do Open Finance). A sincronização não lê estes.
  listarPausadas(): Promise<string[]>
  obterCasaId(pluggyItemId: string): Promise<string>
  salvarConexao(casaId: string, dados: DadosConexao): Promise<{ id: string; leituraAnterior: string | null }>
  marcarLeitura(conexaoId: string, quando: string): Promise<void>
  // Remove uma conexão que nunca carregou nada. Recusa se já houve leitura, se tem contas ou investimentos, ou se vem das variáveis da Vercel.
  removerSeNuncaCarregou(casaId: string, conexaoId: string, protegidos: string[]): Promise<ResultadoRemocao>
  // Contas já movidas para outro espaço continuam onde estão: a leitura não devolve a conta para o espaço da conexão.
  salvarContas(linhas: Linha[]): Promise<Map<string, string>>
  // Espaço (casa) de cada conta, pelo id da conta; as movimentações e faturas lidas ficam no espaço da conta.
  casaDasContas(contaIds: string[]): Promise<Map<string, string>>
  salvarTransacoes(linhas: Linha[]): Promise<number>
  salvarFaturas(linhas: Linha[]): Promise<number>
  // Devolve o id (uuid) de cada investimento, pelo id do Pluggy, para ligar o histórico.
  // Investimento já movido para outro espaço continua onde está: a leitura não o devolve para o espaço da conexão.
  salvarInvestimentos(linhas: Linha[]): Promise<Map<string, string>>
  // Espaço (casa) de cada investimento, pelo id do investimento; o retrato diário fica no espaço dele.
  casaDosInvestimentos(investimentoIds: string[]): Promise<Map<string, string>>
  salvarHistoricoInvestimentos(linhas: Linha[]): Promise<number>
}

export type ResultadoRemocao = 'removida' | 'ja_carregou' | 'protegida' | 'nao_encontrada'

const LOTE = 500

function falha(acao: string, erro: { message: string } | null): never {
  // Só a ação e a mensagem do banco; nunca dados da linha.
  throw new Error(`Falha ao ${acao}: ${erro?.message ?? 'erro desconhecido'}`)
}

export function criarBancoRepo(db: SupabaseClient): BancoRepo {
  async function upsertEmLotes(tabela: string, linhas: Linha[], conflito: string): Promise<number> {
    for (let i = 0; i < linhas.length; i += LOTE) {
      const { error } = await db.from(tabela).upsert(linhas.slice(i, i + LOTE), { onConflict: conflito })
      if (error) falha(`gravar ${tabela}`, error)
    }
    return linhas.length
  }

  return {
    async listarConexoes() {
      const { data, error } = await db.from('conexoes_bancarias').select('pluggy_item_id, ultima_leitura_em').order('criada_em', { ascending: true })
      if (error) falha('listar as conexões', error)
      return (data ?? []).map((r) => ({ itemId: String(r.pluggy_item_id), lida: r.ultima_leitura_em !== null }))
    },

    async listarPausadas() {
      const { data, error } = await db.from('conexoes_bancarias').select('pluggy_item_id').not('leitura_pausada_em', 'is', null)
      if (error) falha('listar as conexões pausadas', error)
      return (data ?? []).map((r) => String(r.pluggy_item_id))
    },

    async obterCasaId(pluggyItemId) {
      const existente = await db
        .from('conexoes_bancarias')
        .select('casa_id')
        .eq('pluggy_item_id', pluggyItemId)
        .maybeSingle()
      if (existente.error) falha('buscar a conexão', existente.error)
      if (existente.data) return existente.data.casa_id as string

      // Sem ninguém na frente (leitura em segundo plano), a conexão nova é da família. Casas pessoais não entram.
      const casaId = casaDaFamilia(await listarCasas(db))
      if (!casaId) throw new Error('Esperava exatamente uma casa de família para ligar a conexão; há 0 ou mais de 1.')
      return casaId
    },

    async removerSeNuncaCarregou(casaId, conexaoId, protegidos) {
      const c = await db.from('conexoes_bancarias').select('pluggy_item_id, ultima_leitura_em').eq('id', conexaoId).eq('casa_id', casaId).maybeSingle()
      if (c.error) falha('ler a conexão', c.error)
      if (!c.data) return 'nao_encontrada'
      if (protegidos.includes(String(c.data.pluggy_item_id))) return 'protegida'
      if (c.data.ultima_leitura_em !== null) return 'ja_carregou'
      // O banco apaga em cascata contas, lançamentos e investimentos da conexão: por isso só segue se não houver nenhum.
      for (const tabela of ['contas_bancarias', 'investimentos']) {
        const n = await db.from(tabela).select('id', { count: 'exact', head: true }).eq('conexao_id', conexaoId)
        if (n.error) falha('conferir os dados da conexão', n.error)
        if ((n.count ?? 0) > 0) return 'ja_carregou'
      }
      const r = await db.from('conexoes_bancarias').delete().eq('id', conexaoId).eq('casa_id', casaId).is('ultima_leitura_em', null)
      if (r.error) falha('remover a conexão', r.error)
      return 'removida'
    },

    async salvarConexao(casaId, d) {
      const antes = await db
        .from('conexoes_bancarias')
        .select('ultima_leitura_em')
        .eq('pluggy_item_id', d.pluggyItemId)
        .maybeSingle()
      if (antes.error) falha('ler a conexão', antes.error)

      const { data, error } = await db
        .from('conexoes_bancarias')
        .upsert(
          {
            casa_id: casaId,
            pluggy_item_id: d.pluggyItemId,
            apelido: d.apelido,
            status: d.status,
            autorizacao_expira_em: d.autorizacaoExpiraEm,
          },
          { onConflict: 'pluggy_item_id' },
        )
        .select('id')
        .single()
      if (error || !data) falha('gravar a conexão', error)
      return { id: data.id as string, leituraAnterior: (antes.data?.ultima_leitura_em as string | null) ?? null }
    },

    async marcarLeitura(conexaoId, quando) {
      const { error } = await db.from('conexoes_bancarias').update({ ultima_leitura_em: quando }).eq('id', conexaoId)
      if (error) falha('marcar a leitura', error)
    },

    async casaDasContas(contaIds) {
      const mapa = new Map<string, string>()
      for (let i = 0; i < contaIds.length; i += LOTE) {
        const { data, error } = await db.from('contas_bancarias').select('id, casa_id').in('id', contaIds.slice(i, i + LOTE))
        if (error) falha('ler o espaço das contas', error)
        for (const r of data ?? []) mapa.set(r.id as string, r.casa_id as string)
      }
      return mapa
    },

    async salvarContas(linhas) {
      const mapa = new Map<string, string>()
      for (let i = 0; i < linhas.length; i += LOTE) {
        const lote = linhas.slice(i, i + LOTE)
        // Quem já existe mantém o espaço atual (pode ter sido movida); só a conta nova nasce no espaço da conexão.
        const conexaoId = lote[0]?.conexao_id
        const { data: existentes, error: erroLeitura } = await db
          .from('contas_bancarias')
          .select('pluggy_id, casa_id')
          .eq('conexao_id', conexaoId as string)
          .in('pluggy_id', lote.map((l) => l.pluggy_id as string))
        if (erroLeitura) falha('ler contas_bancarias', erroLeitura)
        const casaAtual = new Map((existentes ?? []).map((e) => [e.pluggy_id as string, e.casa_id as string]))
        const linhasFinais = lote.map((l) => ({ ...l, casa_id: casaAtual.get(l.pluggy_id as string) ?? l.casa_id }))
        const { data, error } = await db
          .from('contas_bancarias')
          .upsert(linhasFinais, { onConflict: 'conexao_id,pluggy_id' })
          .select('id, pluggy_id')
        if (error) falha('gravar contas_bancarias', error)
        for (const r of data ?? []) mapa.set(r.pluggy_id as string, r.id as string)
      }
      return mapa
    },

    salvarTransacoes: (l) => upsertEmLotes('transacoes_bancarias', l, 'conta_id,pluggy_id'),
    salvarFaturas: (l) => upsertEmLotes('faturas_cartao', l, 'conta_id,pluggy_id'),
    async casaDosInvestimentos(investimentoIds) {
      const mapa = new Map<string, string>()
      for (let i = 0; i < investimentoIds.length; i += LOTE) {
        const { data, error } = await db.from('investimentos').select('id, casa_id').in('id', investimentoIds.slice(i, i + LOTE))
        if (error) falha('ler o espaço dos investimentos', error)
        for (const r of data ?? []) mapa.set(r.id as string, r.casa_id as string)
      }
      return mapa
    },
    async salvarInvestimentos(linhas) {
      const mapa = new Map<string, string>()
      for (let i = 0; i < linhas.length; i += LOTE) {
        const lote = linhas.slice(i, i + LOTE)
        // Quem já existe mantém o espaço atual (pode ter sido movido); só o investimento novo nasce no espaço da conexão.
        const conexaoId = lote[0]?.conexao_id
        const { data: existentes, error: erroLeitura } = await db
          .from('investimentos')
          .select('pluggy_id, casa_id')
          .eq('conexao_id', conexaoId as string)
          .in('pluggy_id', lote.map((l) => l.pluggy_id as string))
        if (erroLeitura) falha('ler investimentos', erroLeitura)
        const casaAtual = new Map((existentes ?? []).map((e) => [e.pluggy_id as string, e.casa_id as string]))
        const linhasFinais = lote.map((l) => ({ ...l, casa_id: casaAtual.get(l.pluggy_id as string) ?? l.casa_id }))
        const { data, error } = await db
          .from('investimentos')
          .upsert(linhasFinais, { onConflict: 'conexao_id,pluggy_id' })
          .select('id, pluggy_id')
        if (error) falha('gravar investimentos', error)
        for (const r of data ?? []) mapa.set(r.pluggy_id as string, r.id as string)
      }
      return mapa
    },
    salvarHistoricoInvestimentos: (l) => upsertEmLotes('historico_investimentos', l, 'investimento_id,dia'),
  }
}
