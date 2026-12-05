import type { SupabaseClient } from '@supabase/supabase-js'
import { GRUPOS, categoriasDeRendaProprias, gruposDeRenda, gruposDisponiveis } from '@/lib/financas/categorias'
import { CONTAR_PADRAO, contarValido, type ConfigCartao } from '@/lib/financas/fatura'
import type { RegraUsuario } from '@/lib/financas/tipos'
import type { RendaVigencia } from '@/lib/financas/validar'
import type { PersonalizacaoRepo } from './personalizacao'
import { casaDoEspaco, ESPACO_PADRAO, type Espaco } from '@/lib/espaco/espaco'
import { listarCasas } from './casas-repo'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o cliente de SERVIÇO, e só chegam
// aqui depois de obterCasaId() confirmar, pelo login da pessoa, que ela é da casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// Coluna `sub` ou `natureza` ainda não existe (migration não aplicada): tudo segue sem subcategoria e como regra de gasto.
const COLUNA_AUSENTE = '42703'

export async function listarRegras(db: SupabaseClient): Promise<RegraUsuario[]> {
  let { data, error } = (await db.from('regras_categoria').select('grupo, trecho, transacao_id, sub, natureza').order('criada_em', { ascending: false })) as { data: Record<string, unknown>[] | null; error: { code?: string; message: string } | null }
  if (error?.code === COLUNA_AUSENTE) {
    ;({ data, error } = await db.from('regras_categoria').select('grupo, trecho, transacao_id, sub').order('criada_em', { ascending: false }))
  }
  if (error?.code === COLUNA_AUSENTE) {
    ;({ data, error } = await db.from('regras_categoria').select('grupo, trecho, transacao_id').order('criada_em', { ascending: false }))
  }
  if (error) falha('ler as regras de categoria', error)
  return (data ?? []).map((r: Record<string, unknown>) => ({
    grupo: String(r.grupo),
    ...(r.sub ? { sub: String(r.sub) } : {}),
    ...(r.transacao_id ? { transacaoId: String(r.transacao_id) } : { contem: String(r.trecho) }),
    natureza: r.natureza === 'renda' ? ('renda' as const) : ('gasto' as const),
  }))
}

export async function listarRenda(db: SupabaseClient): Promise<RendaVigencia[]> {
  const { data, error } = await db.from('renda_casa').select('vigente_desde, valor')
  if (error) falha('ler a renda', error)
  return (data ?? []).map((r) => ({ desde: String(r.vigente_desde), valor: Number(r.valor) }))
}

export async function listarOrcamentos(db: SupabaseClient): Promise<Record<string, number>> {
  const { data, error } = await db.from('orcamentos_categoria').select('grupo, teto')
  if (error) falha('ler os orçamentos', error)
  return Object.fromEntries((data ?? []).map((o) => [String(o.grupo), Number(o.teto)]))
}

export async function listarConfigCartao(db: SupabaseClient): Promise<ConfigCartao | null> {
  const { data, error } = await db.from('config_cartao').select('dia_fechamento, dia_vencimento, contar_fatura').maybeSingle()
  if (error) falha('ler a configuração do cartão', error)
  if (!data) return null
  return {
    fechamento: data.dia_fechamento === null ? null : Number(data.dia_fechamento),
    vencimento: Number(data.dia_vencimento),
    contar: contarValido(data.contar_fatura) ? data.contar_fatura : CONTAR_PADRAO,
  }
}

// Só os nomes guardados em `categorias_usuario`; os que vêm das regras entram por gruposDisponiveis().
export async function listarCategoriasUsuario(db: SupabaseClient): Promise<string[]> {
  const { data, error } = await db.from('categorias_usuario').select('nome')
  if (error) falha('ler as categorias', error)
  return (data ?? []).map((c) => String(c.nome))
}

// Só os nomes guardados em `categorias_renda_usuario`; os que vêm das regras de renda entram por gruposDeRenda().
export async function listarCategoriasRendaUsuario(db: SupabaseClient): Promise<string[]> {
  const { data, error } = await db.from('categorias_renda_usuario').select('nome')
  if (error) {
    // Tabela ainda não existe (migration não aplicada): é como se a pessoa não tivesse criado nenhuma.
    if (error.code === '42P01' || error.code === 'PGRST205') return []
    falha('ler as categorias de renda', error)
  }
  return (data ?? []).map((c) => String(c.nome))
}

// As regras e as listas de categorias que a pessoa pode escolher (as do Levia mais as suas): `grupos` para gastos, `gruposRenda` para entradas.
export async function carregarCategorias(db: SupabaseClient): Promise<{ regras: RegraUsuario[]; grupos: string[]; gruposRenda: string[] }> {
  const [regras, extras, extrasRenda] = await Promise.all([listarRegras(db), listarCategoriasUsuario(db), listarCategoriasRendaUsuario(db)])
  return { regras, grupos: gruposDisponiveis(regras, extras), gruposRenda: gruposDeRenda(regras, extrasRenda) }
}

// As regras têm índices únicos PARCIAIS (só onde trecho ou transacao_id existe), e o `upsert` do Supabase
// não consegue usá-los em ON CONFLICT. Por isso: atualiza e, se não havia nada, cria.
export async function gravarRegra(db: SupabaseClient, casaId: string, chave: { trecho: string } | { transacao_id: string }, grupo: string, acao: string, sub: string | null = null, natureza: 'gasto' | 'renda' = 'gasto'): Promise<void> {
  const [coluna, valor] = Object.entries(chave)[0]
  // A natureza só viaja na regra de renda (a de gasto é o padrão da coluna). Por nome, a regra de gasto e a de renda são linhas diferentes.
  const extra = natureza === 'renda' ? { natureza } : {}
  // A subcategoria vai junto (nula limpa a anterior). Se a coluna ainda não existe e não há subcategoria, grava como antes.
  let consulta = db.from('regras_categoria').update({ grupo, sub, ...extra }).eq('casa_id', casaId).eq(coluna, valor)
  if (coluna === 'trecho') consulta = consulta.eq('natureza', natureza)
  let atual = await consulta.select('id')
  if (atual.error?.code === COLUNA_AUSENTE && sub === null && natureza === 'gasto') atual = await db.from('regras_categoria').update({ grupo }).eq('casa_id', casaId).eq(coluna, valor).select('id')
  if (atual.error) falha(acao, atual.error)
  if ((atual.data ?? []).length > 0) return
  let nova = await db.from('regras_categoria').insert({ casa_id: casaId, grupo, sub, ...extra, ...chave })
  if (nova.error?.code === COLUNA_AUSENTE && sub === null && natureza === 'gasto') nova = await db.from('regras_categoria').insert({ casa_id: casaId, grupo, ...chave })
  if (nova.error) falha(acao, nova.error)
}

// `espaco` é a escolha da pessoa (seletor Tudo/Meu/Família). Sem ela, vale a família.
export function criarPersonalizacaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco: Espaco = ESPACO_PADRAO): PersonalizacaoRepo {
  return {
    async obterCasaId() {
      // "casas" só responde a membros com segundo fator (política sou_membro_da_casa): são só as casas da pessoa.
      // Em "Tudo" devolve null de propósito: ninguém grava sem escolher Meu ou Família.
      return casaDoEspaco(await listarCasas(usuarioDb), espaco)
    },
    async listarDescricoes() {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id, descricao').limit(10000)
      if (error) falha('ler as descrições', error)
      return (data ?? []).map((t) => ({ id: String(t.id), descricao: String(t.descricao) }))
    },
    async casaDoLancamento(transacaoId) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('casa_id').eq('id', transacaoId).maybeSingle()
      if (error) falha('conferir a casa do lançamento', error)
      return data?.casa_id ? String(data.casa_id) : null
    },
    async transacaoVisivel(transacaoId) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id').eq('id', transacaoId).maybeSingle()
      if (error) falha('conferir a compra', error)
      return Boolean(data)
    },
    async salvarRegraTrecho(casaId, trecho, grupo, sub = null, natureza = 'gasto') {
      await gravarRegra(servicoDb, casaId, { trecho }, grupo, 'gravar a regra', sub, natureza)
    },
    async salvarRegraTransacao(casaId, transacaoId, grupo, sub = null, natureza = 'gasto') {
      await gravarRegra(servicoDb, casaId, { transacao_id: transacaoId }, grupo, 'gravar a correção', sub, natureza)
    },
    async entradaVisivel(transacaoId) {
      // Entrada de verdade: crédito (valor positivo) numa conta corrente que a pessoa enxerga (RLS).
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('valor, contas_bancarias(tipo)').eq('id', transacaoId).maybeSingle()
      if (error) falha('conferir a entrada', error)
      if (!data) return false
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      return conta?.tipo === 'BANK' && Number(data.valor) > 0
    },
    async apagarRegraTransacao(transacaoId) {
      const { error } = await servicoDb.from('regras_categoria').delete().eq('transacao_id', transacaoId)
      if (error) falha('limpar a correção da compra', error)
    },
    async salvarRenda(casaId, desde, valor) {
      const { error } = await servicoDb.from('renda_casa').upsert({ casa_id: casaId, vigente_desde: desde, valor }, { onConflict: 'casa_id,vigente_desde' })
      if (error) falha('gravar a renda', error)
    },
    async salvarOrcamento(casaId, grupo, teto) {
      const { error } = await servicoDb.from('orcamentos_categoria').upsert({ casa_id: casaId, grupo, teto, atualizado_em: new Date().toISOString() }, { onConflict: 'casa_id,grupo' })
      if (error) falha('gravar o orçamento', error)
    },
    async salvarConfigCartao(casaId, config, contar) {
      const { error } = await servicoDb
        .from('config_cartao')
        .upsert({ casa_id: casaId, dia_fechamento: config.fechamento, dia_vencimento: config.vencimento, contar_fatura: contar, atualizado_em: new Date().toISOString() }, { onConflict: 'casa_id' })
      if (error) falha('gravar a configuração do cartão', error)
    },
    async cartaoExiste(id) {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('id').eq('id', id).eq('tipo', 'CREDIT').maybeSingle()
      if (error) falha('ler o cartão', error)
      return Boolean(data)
    },
    async salvarConfigCartaoConta(casaId, contaId, config) {
      const { error } = await servicoDb
        .from('config_cartao_conta')
        .upsert({ casa_id: casaId, conta_id: contaId, dia_fechamento: config.fechamento, dia_vencimento: config.vencimento, atualizado_em: new Date().toISOString() }, { onConflict: 'conta_id' })
      if (error) falha('gravar as datas do cartão', error)
    },
    async listarCategoriasProprias() {
      const [nomes, regras] = await Promise.all([listarCategoriasUsuario(usuarioDb), listarRegras(usuarioDb)])
      return [...new Set([...nomes, ...regras.filter((r) => r.natureza !== 'renda').map((r) => r.grupo)])].filter((g) => !GRUPOS.includes(g))
    },
    async listarCategoriasRendaProprias() {
      const [nomes, regras] = await Promise.all([listarCategoriasRendaUsuario(usuarioDb), listarRegras(usuarioDb)])
      return categoriasDeRendaProprias(regras, nomes)
    },
    async listarNomesBancos() {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('nome')
      if (error) falha('ler as contas', error)
      return (data ?? []).map((c) => String(c.nome))
    },
    async salvarApelidoBanco(casaId, original, apelido) {
      const { error } = await servicoDb
        .from('apelidos_banco')
        .upsert({ casa_id: casaId, nome_original: original, apelido, atualizado_em: new Date().toISOString() }, { onConflict: 'casa_id,nome_original' })
      if (error) falha('salvar o nome do banco', error)
    },
    async removerApelidoBanco(casaId, original) {
      const { error } = await servicoDb.from('apelidos_banco').delete().eq('casa_id', casaId).eq('nome_original', original)
      if (error) falha('voltar ao nome original', error)
    },
    async salvarNota(casaId, transacaoId, nota) {
      const { error } = await servicoDb
        .from('notas_transacao')
        .upsert({ transacao_id: transacaoId, casa_id: casaId, nota, atualizado_em: new Date().toISOString() }, { onConflict: 'transacao_id' })
      if (error) falha('salvar a observação', error)
    },
    async removerNota(transacaoId) {
      const { error } = await servicoDb.from('notas_transacao').delete().eq('transacao_id', transacaoId)
      if (error) falha('apagar a observação', error)
    },
    async criarCategoria(casaId, nome) {
      const { error } = await servicoDb.from('categorias_usuario').upsert({ casa_id: casaId, nome }, { onConflict: 'casa_id,nome' })
      if (error) falha('criar a categoria', error)
    },
    async renomearCategoria(casaId, de, para) {
      // Em passos que podem ser repetidos sem estragar nada: o nome novo entra primeiro e o antigo sai por último.
      const nova = await servicoDb.from('categorias_usuario').upsert({ casa_id: casaId, nome: para }, { onConflict: 'casa_id,nome' })
      if (nova.error) falha('criar o novo nome', nova.error)
      const regras = await servicoDb.from('regras_categoria').update({ grupo: para }).eq('casa_id', casaId).eq('grupo', de).eq('natureza', 'gasto')
      if (regras.error) falha('atualizar as regras', regras.error)
      const tetos = await servicoDb.from('orcamentos_categoria').update({ grupo: para }).eq('casa_id', casaId).eq('grupo', de)
      if (tetos.error) falha('atualizar o teto', tetos.error)
      const velha = await servicoDb.from('categorias_usuario').delete().eq('casa_id', casaId).eq('nome', de)
      if (velha.error) falha('remover o nome antigo', velha.error)
    },
    async apagarCategoria(casaId, nome) {
      const regras = await servicoDb.from('regras_categoria').delete().eq('casa_id', casaId).eq('grupo', nome).eq('natureza', 'gasto')
      if (regras.error) falha('apagar as regras', regras.error)
      const tetos = await servicoDb.from('orcamentos_categoria').delete().eq('casa_id', casaId).eq('grupo', nome)
      if (tetos.error) falha('apagar o teto', tetos.error)
      const cat = await servicoDb.from('categorias_usuario').delete().eq('casa_id', casaId).eq('nome', nome)
      if (cat.error) falha('apagar a categoria', cat.error)
    },
    async criarCategoriaRenda(casaId, nome) {
      const { error } = await servicoDb.from('categorias_renda_usuario').upsert({ casa_id: casaId, nome }, { onConflict: 'casa_id,nome' })
      if (error) falha('criar a categoria de renda', error)
    },
    async renomearCategoriaRenda(casaId, de, para) {
      // Mesma ideia das categorias de gasto: o nome novo entra primeiro e o antigo sai por último, em passos repetíveis.
      const nova = await servicoDb.from('categorias_renda_usuario').upsert({ casa_id: casaId, nome: para }, { onConflict: 'casa_id,nome' })
      if (nova.error) falha('criar o novo nome', nova.error)
      const regras = await servicoDb.from('regras_categoria').update({ grupo: para }).eq('casa_id', casaId).eq('grupo', de).eq('natureza', 'renda')
      if (regras.error) falha('atualizar as regras de renda', regras.error)
      const velha = await servicoDb.from('categorias_renda_usuario').delete().eq('casa_id', casaId).eq('nome', de)
      if (velha.error) falha('remover o nome antigo', velha.error)
    },
    async apagarCategoriaRenda(casaId, nome) {
      // As entradas voltam para "Sem categoria" (a regra some). Nenhum lançamento é apagado.
      const regras = await servicoDb.from('regras_categoria').delete().eq('casa_id', casaId).eq('grupo', nome).eq('natureza', 'renda')
      if (regras.error) falha('apagar as regras de renda', regras.error)
      const cat = await servicoDb.from('categorias_renda_usuario').delete().eq('casa_id', casaId).eq('nome', nome)
      if (cat.error) falha('apagar a categoria de renda', cat.error)
    },
    async removerOrcamento(casaId, grupo) {
      const { error } = await servicoDb.from('orcamentos_categoria').delete().eq('casa_id', casaId).eq('grupo', grupo)
      if (error) falha('remover o orçamento', error)
    },
  }
}
