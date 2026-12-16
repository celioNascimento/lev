import type { SupabaseClient } from '@supabase/supabase-js'
import type { Compromisso, Convite, Membro, Repeticao, Resposta } from '@/lib/quadro/agenda'
import { diferencaDeFilhos } from '@/lib/quadro/filhos-compromisso'
import type { ItemCompra, PapelQuadro } from '@/lib/quadro/compras'
import type { Pedido, RespostaDeAdulto, Situacao } from '@/lib/quadro/pedidos'
import type { Lembrete } from '@/lib/quadro/lembretes'
import type { Tarefa } from '@/lib/quadro/tarefas'
import type { AgendaRepo } from './quadro-agenda'
import type { ComprasRepo, ContextoQuadro } from './quadro-compras'
import type { LembretesRepo } from './quadro-lembretes'
import type { PedidosRepo } from './quadro-pedidos'
import type { TarefasRepo } from './quadro-tarefas'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'

// O Quadro da Família é só da casa de família, para qualquer papel (adulto, filho, tablet). Por isso não usa o seletor Tudo/Meu/Família.
// Leituras usam o cliente do USUÁRIO (RLS, função sou_da_casa). Gravações usam o de SERVIÇO, só depois de contexto() confirmar,
// pelo login da pessoa, que ela é da família e qual é o papel dela.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// A família da pessoa e o papel dela. Vem de uma função do banco que só responde a membro com segundo fator.
// Sem a função (migration não aplicada) ou sem família, devolve nulo e a tela abre vazia.
export async function contextoDoQuadro(db: SupabaseClient): Promise<ContextoQuadro | null> {
  const { data, error } = await db.rpc('casas_do_quadro')
  if (error) {
    if (error.code && (TABELA_AUSENTE.has(error.code) || error.code === '42883' || error.code === 'PGRST202')) return null
    falha('conferir a família', error)
  }
  const linha = (data as { casa_id: unknown; papel: unknown }[] | null)?.[0]
  if (!linha) return null
  const papel = linha.papel === 'filho' || linha.papel === 'quadro' ? linha.papel : 'adulto'
  return { casaId: String(linha.casa_id), papel }
}

export async function listarCompras(db: SupabaseClient, casaId: string): Promise<ItemCompra[]> {
  const { data, error } = await db
    .from('quadro_compras')
    .select('id, nome, loja, quantidade, comprado, comprado_por, criada_em')
    .eq('casa_id', casaId)
    .order('criada_em', { ascending: true })
    .limit(1000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler a lista de compras', error)
  }
  return (data ?? []).map((l) => ({
    id: String(l.id),
    nome: String(l.nome),
    loja: l.loja === null ? null : String(l.loja),
    quantidade: l.quantidade === null ? null : String(l.quantidade),
    comprado: Boolean(l.comprado),
    compradoPor: l.comprado_por === null ? null : String(l.comprado_por),
    criadaEm: String(l.criada_em),
  }))
}

export function criarComprasRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): ComprasRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    async contarAbertos(casaId) {
      const { count, error } = await usuarioDb.from('quadro_compras').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).eq('comprado', false)
      if (error) falha('contar os itens da lista', error)
      return count ?? 0
    },
    async inserir(casaId, usuarioId, item) {
      const { error } = await servicoDb.from('quadro_compras').insert({ casa_id: casaId, criado_por: usuarioId, nome: item.nome, loja: item.loja, quantidade: item.quantidade })
      if (error) falha('adicionar à lista', error)
    },
    async marcar(casaId, id, comprado, usuarioId) {
      const { error } = await servicoDb
        .from('quadro_compras')
        .update({ comprado, comprado_por: comprado ? usuarioId : null, comprado_em: comprado ? new Date().toISOString() : null })
        .eq('casa_id', casaId)
        .eq('id', id)
      if (error) falha('marcar o item', error)
    },
    async apagar(casaId, id) {
      const { error } = await servicoDb.from('quadro_compras').delete().eq('casa_id', casaId).eq('id', id)
      if (error) falha('apagar o item', error)
    },
    async limparComprados(casaId) {
      const { error } = await servicoDb.from('quadro_compras').delete().eq('casa_id', casaId).eq('comprado', true)
      if (error) falha('limpar os itens comprados', error)
    },
  }
}

// ---- agenda ----

const hora = (v: unknown) => (v === null || v === undefined ? null : String(v).slice(0, 5))
const papelDe = (v: unknown): PapelQuadro => (v === 'filho' || v === 'quadro' ? v : 'adulto')

// Quem divide a família (nome e papel). Função do banco: filho e tablet não leem a tabela de perfis.
export async function listarMembros(db: SupabaseClient, casaId: string): Promise<Membro[]> {
  const { data, error } = await db.rpc('membros_do_quadro', { p_casa: casaId })
  if (error) {
    if (error.code && (error.code === '42883' || error.code === 'PGRST202')) return []
    falha('ler os membros da família', error)
  }
  return ((data ?? []) as { user_id: unknown; nome: unknown; papel: unknown }[]).map((m) => ({ userId: String(m.user_id), nome: m.nome ? String(m.nome) : null, papel: papelDe(m.papel) }))
}

// O mesmo, para o cliente de SERVIÇO (sem pessoa logada): a função do banco confere auth.uid(), que ali é nulo, e devolveria a lista vazia.
// Quem chama já conferiu no servidor que a pessoa é da família; aqui só se lê nome e papel dos membros dela.
export async function listarMembrosPeloServico(servicoDb: SupabaseClient, casaId: string): Promise<Membro[]> {
  const { data, error } = await servicoDb.from('casa_membros').select('user_id, papel, criado_em').eq('casa_id', casaId).order('criado_em', { ascending: true })
  if (error) falha('ler os membros da família', error)
  const linhas = (data ?? []) as { user_id: unknown; papel: unknown }[]
  if (linhas.length === 0) return []
  const ids = linhas.map((l) => String(l.user_id))
  const { data: perfis, error: e2 } = await servicoDb.from('perfis_pessoa').select('user_id, nome').in('user_id', ids)
  if (e2) falha('ler os nomes da família', e2)
  const nomes = new Map(((perfis ?? []) as { user_id: unknown; nome: unknown }[]).map((p) => [String(p.user_id), p.nome ? String(p.nome) : null]))
  return linhas.map((l) => ({ userId: String(l.user_id), nome: nomes.get(String(l.user_id)) ?? null, papel: papelDe(l.papel) }))
}

export const COLUNAS_COMPROMISSO = 'id, titulo, dia, hora_inicio, hora_fim, local, repete, repete_ate, so_adultos, para_todos, criado_por, origem, para_quem'

export function compromissoDaLinha(l: Record<string, unknown>): Compromisso {
  return {
    id: String(l.id),
    titulo: String(l.titulo),
    dia: String(l.dia),
    horaInicio: hora(l.hora_inicio),
    horaFim: hora(l.hora_fim),
    local: l.local === null ? null : String(l.local),
    repete: String(l.repete) as Repeticao,
    repeteAte: l.repete_ate === null ? null : String(l.repete_ate),
    soAdultos: Boolean(l.so_adultos),
    paraTodos: Boolean(l.para_todos),
    criadoPor: l.criado_por === null ? null : String(l.criado_por),
    origem: l.origem === 'muse' ? 'muse' : null,
    paraQuem: l.para_quem == null ? null : String(l.para_quem),
  }
}

// Os filhos ligados a cada compromisso (docs/passagem-compromissos-dos-filhos.md). Pelo RLS o adulto lê todos; o filho, só a própria linha.
// Compromisso sem filhos não aparece no mapa. Banco sem a tabela ainda (migration não aplicada) = ninguém tem filhos.
export async function filhosDosCompromissos(db: SupabaseClient, casaId: string, compromissoIds: string[]): Promise<Map<string, string[]>> {
  const mapa = new Map<string, string[]>()
  if (compromissoIds.length === 0) return mapa
  const { data, error } = await db.from('quadro_compromisso_filhos').select('compromisso_id, filho_id').eq('casa_id', casaId).in('compromisso_id', compromissoIds).limit(5000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return mapa
    falha('ler os filhos dos compromissos', error)
  }
  for (const l of data ?? []) {
    const id = String(l.compromisso_id)
    mapa.set(id, [...(mapa.get(id) ?? []), String(l.filho_id)])
  }
  return mapa
}

// Quais filhos da casa ainda não têm acesso (perfil dormente). Só para a tela avisar "sem acesso ainda" ao lado do nome.
// Cliente de SERVIÇO: quem chama já confirmou, pelo login, que a pessoa é adulto da casa. Falha ou banco sem a coluna = ninguém dormente.
export async function filhosDormentes(servicoDb: SupabaseClient, casaId: string): Promise<string[]> {
  const { data, error } = await servicoDb.from('casa_membros').select('user_id').eq('casa_id', casaId).eq('papel', 'filho').eq('dormente', true)
  if (error) return []
  return (data ?? []).map((l) => String(l.user_id))
}

// Os compromissos de um filho (ligados a ele), do mais antigo ao mais novo. Cliente de SERVIÇO: quem chama já confirmou o adulto e a casa.
// Banco sem a tabela ainda = nenhum. Cada compromisso volta com `filhos` (todos os filhos dele, não só este).
export async function compromissosDoFilho(servicoDb: SupabaseClient, casaId: string, filhoId: string): Promise<Compromisso[]> {
  const { data: ligacoes, error } = await servicoDb.from('quadro_compromisso_filhos').select('compromisso_id').eq('casa_id', casaId).eq('filho_id', filhoId).limit(1000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler os compromissos do filho', error)
  }
  const ids = (ligacoes ?? []).map((l) => String(l.compromisso_id))
  if (ids.length === 0) return []
  const { data, error: e2 } = await servicoDb.from('quadro_compromissos').select(COLUNAS_COMPROMISSO).eq('casa_id', casaId).in('id', ids).order('dia', { ascending: true }).limit(1000)
  if (e2) falha('ler os compromissos do filho', e2)
  const compromissos = (data ?? []).map((l) => compromissoDaLinha(l as Record<string, unknown>))
  const filhos = await filhosDosCompromissos(servicoDb, casaId, compromissos.map((c) => c.id))
  return compromissos.map((c) => comOsFilhos(c, filhos))
}

// Acrescenta `filhos` só nos compromissos que têm (os outros ficam exatamente como eram).
const comOsFilhos = (c: Compromisso, filhos: Map<string, string[]>): Compromisso => (filhos.has(c.id) ? { ...c, filhos: filhos.get(c.id) } : c)

// Compromissos (e convites) que a pessoa enxerga, pelo RLS, que podem cair entre `de` e `ate`:
// os únicos dentro da janela e os que se repetem e já começaram.
export async function listarAgenda(db: SupabaseClient, casaId: string, de: string, ate: string): Promise<{ compromissos: Compromisso[]; convites: Convite[] }> {
  const { data, error } = await db
    .from('quadro_compromissos')
    .select(COLUNAS_COMPROMISSO)
    .eq('casa_id', casaId)
    .lte('dia', ate)
    .or(`repete.neq.nao,dia.gte.${de}`)
    .order('dia', { ascending: true })
    .limit(1000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return { compromissos: [], convites: [] }
    falha('ler a agenda', error)
  }
  const linhas: Compromisso[] = (data ?? []).map(compromissoDaLinha)
  if (linhas.length === 0) return { compromissos: linhas, convites: [] }
  const filhos = await filhosDosCompromissos(db, casaId, linhas.map((x) => x.id))
  const compromissos = linhas.map((c) => comOsFilhos(c, filhos))
  const c = await db.from('quadro_convites').select('compromisso_id, user_id, resposta, recado').eq('casa_id', casaId).in('compromisso_id', compromissos.map((x) => x.id)).limit(5000)
  if (c.error) falha('ler os convites', c.error)
  const convites: Convite[] = (c.data ?? []).map((l) => ({ compromissoId: String(l.compromisso_id), userId: String(l.user_id), resposta: (l.resposta ?? null) as Resposta | null, recado: l.recado === null ? null : String(l.recado) }))
  return { compromissos, convites }
}

export function criarAgendaRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): AgendaRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    membros: (casaId) => listarMembros(usuarioDb, casaId),
    async criar(casaId, usuarioId, c, convidados, origem) {
      const { data, error } = await servicoDb
        .from('quadro_compromissos')
        .insert({
          casa_id: casaId, criado_por: usuarioId, origem: origem ?? null, titulo: c.titulo, dia: c.dia, hora_inicio: c.horaInicio, hora_fim: c.horaFim, local: c.local,
          repete: c.repete, repete_ate: c.repeteAte, so_adultos: c.soAdultos, para_todos: c.paraTodos, para_quem: c.paraQuem ?? null,
        })
        .select('id')
        .single()
      if (error) falha('criar o compromisso', error)
      if (convidados.length > 0) {
        const convites = await servicoDb.from('quadro_convites').insert(convidados.map((u) => ({ casa_id: casaId, compromisso_id: data.id, user_id: u })))
        if (convites.error) {
          // Sem os convites o compromisso fica pela metade: desfaz (só este, que acabou de nascer).
          await servicoDb.from('quadro_compromissos').delete().eq('casa_id', casaId).eq('id', data.id)
          falha('convidar a família', convites.error)
        }
      }
      if (c.filhos && c.filhos.length > 0) {
        const ligacao = await servicoDb.from('quadro_compromisso_filhos').insert(c.filhos.map((f) => ({ casa_id: casaId, compromisso_id: data.id, filho_id: f })))
        if (ligacao.error) {
          // Sem os filhos o compromisso ficaria sem dono (ninguém o veria direito): desfaz (só este, que acabou de nascer; convites vão junto).
          await servicoDb.from('quadro_compromissos').delete().eq('casa_id', casaId).eq('id', data.id)
          falha('ligar os filhos ao compromisso', ligacao.error)
        }
      }
      return String(data.id)
    },
    async responder(casaId, compromissoId, usuarioId, resposta, recado) {
      const { data, error } = await servicoDb
        .from('quadro_convites')
        .update({ resposta, recado, respondido_em: new Date().toISOString() })
        .eq('casa_id', casaId)
        .eq('compromisso_id', compromissoId)
        .eq('user_id', usuarioId)
        .select('id')
      if (error) falha('gravar a resposta', error)
      return (data?.length ?? 0) > 0
    },
    async compromissoDaCasa(casaId, id) {
      const { data, error } = await servicoDb.from('quadro_compromissos').select('id').eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('conferir o compromisso', error)
      return Boolean(data)
    },
    async apagar(casaId, id) {
      const { error } = await servicoDb.from('quadro_compromissos').delete().eq('casa_id', casaId).eq('id', id)
      if (error) falha('apagar o compromisso', error)
    },
    async compromisso(casaId, id) {
      const { data, error } = await servicoDb.from('quadro_compromissos').select(COLUNAS_COMPROMISSO).eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o compromisso', error)
      if (!data) return null
      const convites = await servicoDb.from('quadro_convites').select('user_id').eq('casa_id', casaId).eq('compromisso_id', id).limit(200)
      if (convites.error) falha('ler os convites', convites.error)
      const filhos = await filhosDosCompromissos(servicoDb, casaId, [id])
      return { compromisso: comOsFilhos(compromissoDaLinha(data), filhos), convidados: (convites.data ?? []).map((l) => String(l.user_id)) }
    },
    async editar(casaId, id, c, convites) {
      // Ordem pensada para repetir sem estragar: primeiro zera as respostas (se o dia ou a hora mudaram), depois grava o compromisso,
      // depois tira e acrescenta convites. Se algo falhar no meio, editar de novo refaz só o que falta.
      if (convites.zerar) {
        const { error } = await servicoDb.from('quadro_convites').update({ resposta: null, recado: null, respondido_em: null }).eq('casa_id', casaId).eq('compromisso_id', id)
        if (error) falha('zerar as respostas', error)
      }
      const { error } = await servicoDb
        .from('quadro_compromissos')
        .update({
          titulo: c.titulo, dia: c.dia, hora_inicio: c.horaInicio, hora_fim: c.horaFim, local: c.local,
          repete: c.repete, repete_ate: c.repeteAte, so_adultos: c.soAdultos, para_todos: c.paraTodos,
        })
        .eq('casa_id', casaId)
        .eq('id', id)
      if (error) falha('salvar o compromisso', error)
      if (convites.remover.length > 0) {
        const r = await servicoDb.from('quadro_convites').delete().eq('casa_id', casaId).eq('compromisso_id', id).in('user_id', convites.remover)
        if (r.error) falha('retirar convites', r.error)
      }
      if (convites.adicionar.length > 0) {
        const r = await servicoDb.from('quadro_convites').insert(convites.adicionar.map((u) => ({ casa_id: casaId, compromisso_id: id, user_id: u })))
        if (r.error) falha('convidar', r.error)
      }
      // Filhos: só mexe quando a edição traz a lista (compromisso de filhos). Acrescenta antes de tirar, para nunca ficar sem filho no meio.
      if (c.filhos) {
        const atuais = (await filhosDosCompromissos(servicoDb, casaId, [id])).get(id) ?? []
        const { adicionar, remover } = diferencaDeFilhos(atuais, c.filhos)
        if (adicionar.length > 0) {
          const r = await servicoDb.from('quadro_compromisso_filhos').insert(adicionar.map((f) => ({ casa_id: casaId, compromisso_id: id, filho_id: f })))
          if (r.error) falha('ligar os filhos ao compromisso', r.error)
        }
        if (remover.length > 0) {
          const r = await servicoDb.from('quadro_compromisso_filhos').delete().eq('casa_id', casaId).eq('compromisso_id', id).in('filho_id', remover)
          if (r.error) falha('retirar filhos do compromisso', r.error)
        }
      }
    },
  }
}

// ---- pedidos de permissão ----

// `tipo`, `alvo_id` e `alvo_titulo` vêm da migration 20261216240000_pedidos_de_alteracao.sql: sem ela aplicada, esta leitura falha.
const COLUNAS_PEDIDO = 'id, filho_id, titulo, dia, hora_inicio, local, recado, situacao, recado_resposta, compromisso_id, criada_em, tipo, alvo_id, alvo_titulo'

type LinhaPedido = Record<string, unknown>

const paraPedido = (l: LinhaPedido): Pedido => ({
  id: String(l.id),
  filhoId: String(l.filho_id),
  titulo: String(l.titulo),
  dia: String(l.dia),
  horaInicio: hora(l.hora_inicio),
  local: l.local === null ? null : String(l.local),
  recado: l.recado === null ? null : String(l.recado),
  situacao: String(l.situacao) as Situacao,
  recadoResposta: l.recado_resposta === null ? null : String(l.recado_resposta),
  compromissoId: l.compromisso_id === null ? null : String(l.compromisso_id),
  criadaEm: String(l.criada_em),
  tipo: l.tipo === 'mudar' || l.tipo === 'cancelar' ? l.tipo : 'novo',
  alvoId: l.alvo_id == null ? null : String(l.alvo_id),
  alvoTitulo: l.alvo_titulo == null ? null : String(l.alvo_titulo),
})

// Os pedidos que a pessoa enxerga pelo RLS: o filho vê só os dele; o adulto, os da casa. O tablet não vê nenhum.
export async function listarPedidos(db: SupabaseClient, casaId: string): Promise<Pedido[]> {
  const { data, error } = await db.from('quadro_pedidos').select(COLUNAS_PEDIDO).eq('casa_id', casaId).order('criada_em', { ascending: false }).limit(200)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler os pedidos', error)
  }
  return (data ?? []).map(paraPedido)
}

// Só adultos leem (RLS): quem já abriu cada pedido e o que cada adulto respondeu.
export async function listarVistosERespostas(db: SupabaseClient, casaId: string, pedidoIds: string[]): Promise<{ vistos: { pedidoId: string; userId: string }[]; respostas: (RespostaDeAdulto & { pedidoId: string })[] }> {
  if (pedidoIds.length === 0) return { vistos: [], respostas: [] }
  const [v, r] = await Promise.all([
    db.from('quadro_pedidos_vistos').select('pedido_id, user_id').eq('casa_id', casaId).in('pedido_id', pedidoIds).limit(2000),
    db.from('quadro_pedidos_respostas').select('pedido_id, user_id, decisao, recado').eq('casa_id', casaId).in('pedido_id', pedidoIds).limit(2000),
  ])
  if (v.error) falha('ler quem viu os pedidos', v.error)
  if (r.error) falha('ler as respostas dos pedidos', r.error)
  return {
    vistos: (v.data ?? []).map((l) => ({ pedidoId: String(l.pedido_id), userId: String(l.user_id) })),
    respostas: (r.data ?? []).map((l) => ({ pedidoId: String(l.pedido_id), userId: String(l.user_id), decisao: l.decisao === 'pode' ? ('pode' as const) : ('nao_pode' as const), recado: l.recado === null ? null : String(l.recado) })),
  }
}

export function criarPedidosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): PedidosRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    membros: (casaId) => listarMembros(usuarioDb, casaId),
    async pedido(casaId, id) {
      // Cliente de serviço (não há RLS), mas sempre preso à casa de quem pediu.
      const { data, error } = await servicoDb.from('quadro_pedidos').select(COLUNAS_PEDIDO).eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o pedido', error)
      return data ? paraPedido(data) : null
    },
    async contarAbertosDoFilho(casaId, filhoId) {
      const { count, error } = await servicoDb.from('quadro_pedidos').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).eq('filho_id', filhoId).in('situacao', ['aberto', 'conversar'])
      if (error) falha('contar os pedidos abertos', error)
      return count ?? 0
    },
    async criar(casaId, filhoId, d) {
      // Pedido de alteração leva as colunas novas; o pedido de sempre não toca nelas (o padrão do banco é 'novo').
      const alteracao = d.alteracao ? { tipo: d.alteracao.tipo, alvo_id: d.alteracao.alvoId, alvo_titulo: d.alteracao.alvoTitulo } : {}
      const { error } = await servicoDb.from('quadro_pedidos').insert({ casa_id: casaId, filho_id: filhoId, titulo: d.titulo, dia: d.dia, hora_inicio: d.horaInicio, local: d.local, recado: d.recado, ...alteracao })
      if (error) falha('criar o pedido', error)
    },
    async alvoDoFilho(casaId, filhoId, compromissoId) {
      // Cliente de serviço, sempre preso à casa de quem pediu. A decisão de "pode ou não" é da regra pura (validarPedidoDeAlteracao).
      const { data, error } = await servicoDb.from('quadro_compromissos').select(COLUNAS_COMPROMISSO).eq('casa_id', casaId).eq('id', compromissoId).maybeSingle()
      if (error) falha('ler o compromisso do pedido', error)
      if (!data) return null
      const c = compromissoDaLinha(data as Record<string, unknown>)
      const [filhos, ficha] = await Promise.all([
        filhosDosCompromissos(servicoDb, casaId, [c.id]),
        servicoDb.from('filho_fichas').select('compromissos_liberados').eq('casa_id', casaId).eq('user_id', filhoId).maybeSingle(),
      ])
      if (ficha.error) falha('ler a liberação do filho', ficha.error)
      return { alvo: { id: c.id, titulo: c.titulo, dia: c.dia, filhos: filhos.get(c.id) ?? [] }, liberado: (ficha.data as { compromissos_liberados?: unknown } | null)?.compromissos_liberados === true }
    },
    async contarAbertosDoAlvo(casaId, filhoId, alvoId) {
      const { count, error } = await servicoDb.from('quadro_pedidos').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).eq('filho_id', filhoId).eq('alvo_id', alvoId).in('situacao', ['aberto', 'conversar'])
      if (error) falha('contar os pedidos abertos do compromisso', error)
      return count ?? 0
    },
    async registrarVisto(casaId, pedidoId, userId) {
      const { error } = await servicoDb.from('quadro_pedidos_vistos').upsert({ casa_id: casaId, pedido_id: pedidoId, user_id: userId }, { onConflict: 'pedido_id,user_id', ignoreDuplicates: true })
      if (error) falha('marcar o pedido como visto', error)
    },
    async gravarResposta(casaId, pedidoId, userId, decisao, recado) {
      const { error } = await servicoDb
        .from('quadro_pedidos_respostas')
        .upsert({ casa_id: casaId, pedido_id: pedidoId, user_id: userId, decisao, recado, respondido_em: new Date().toISOString() }, { onConflict: 'pedido_id,user_id' })
      if (error) falha('gravar a resposta', error)
    },
    async vistos(casaId, pedidoId) {
      const { data, error } = await servicoDb.from('quadro_pedidos_vistos').select('user_id').eq('casa_id', casaId).eq('pedido_id', pedidoId)
      if (error) falha('ler quem viu o pedido', error)
      return (data ?? []).map((l) => String(l.user_id))
    },
    async respostas(casaId, pedidoId) {
      const { data, error } = await servicoDb.from('quadro_pedidos_respostas').select('user_id, decisao, recado, respondido_em').eq('casa_id', casaId).eq('pedido_id', pedidoId).order('respondido_em', { ascending: true })
      if (error) falha('ler as respostas do pedido', error)
      return (data ?? []).map((l) => ({ userId: String(l.user_id), decisao: l.decisao === 'pode' ? ('pode' as const) : ('nao_pode' as const), recado: l.recado === null ? null : String(l.recado) }))
    },
    async fechar(casaId, pedidoId, f) {
      let compromissoId: string | null = null
      if (f.compromisso) {
        const { dados: c, criadoPor, convidados } = f.compromisso
        const novo = await servicoDb
          .from('quadro_compromissos')
          .insert({ casa_id: casaId, criado_por: criadoPor, titulo: c.titulo, dia: c.dia, hora_inicio: c.horaInicio, hora_fim: c.horaFim, local: c.local, repete: c.repete, repete_ate: c.repeteAte, so_adultos: c.soAdultos, para_todos: c.paraTodos })
          .select('id')
          .single()
        if (novo.error) falha('criar o compromisso do pedido', novo.error)
        compromissoId = String(novo.data.id)
        const convites = await servicoDb.from('quadro_convites').insert(convidados.map((u) => ({ casa_id: casaId, compromisso_id: compromissoId, user_id: u })))
        if (convites.error) {
          await servicoDb.from('quadro_compromissos').delete().eq('casa_id', casaId).eq('id', compromissoId)
          falha('convidar para o compromisso do pedido', convites.error)
        }
      }
      // Só fecha se ainda não foi decidido (duas respostas ao mesmo tempo não decidem duas vezes).
      const { error } = await servicoDb
        .from('quadro_pedidos')
        .update({ situacao: f.situacao, recado_resposta: f.recadoResposta, compromisso_id: compromissoId, decidida_em: new Date().toISOString() })
        .eq('casa_id', casaId)
        .eq('id', pedidoId)
        .in('situacao', ['aberto', 'conversar'])
      if (error) falha('registrar a decisão do pedido', error)
    },
  }
}

// ---- tarefas ----

export const COLUNAS_TAREFA = 'id, responsavel_id, criado_por, titulo, materia, prazo, repete_semanal, privada, feita_em, conferida_em'

export const paraTarefa = (l: Record<string, unknown>): Tarefa => ({
  id: String(l.id),
  responsavelId: String(l.responsavel_id),
  criadoPor: l.criado_por === null ? null : String(l.criado_por),
  titulo: String(l.titulo),
  materia: l.materia === null ? null : String(l.materia),
  prazo: String(l.prazo),
  repeteSemanal: Boolean(l.repete_semanal),
  privada: Boolean(l.privada),
  feitaEm: l.feita_em === null ? null : String(l.feita_em),
  conferidaEm: l.conferida_em === null ? null : String(l.conferida_em),
})

// As tarefas da casa que a pessoa enxerga pelo RLS (adulto, filho e tablet leem todas). As conferidas antes de `conferidasDesde` ficam de fora.
export async function listarTarefas(db: SupabaseClient, casaId: string, conferidasDesde: string): Promise<Tarefa[]> {
  const { data, error } = await db
    .from('quadro_tarefas')
    .select(COLUNAS_TAREFA)
    .eq('casa_id', casaId)
    .or(`conferida_em.is.null,conferida_em.gte.${conferidasDesde}`)
    .order('prazo', { ascending: true })
    .limit(1000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler as tarefas', error)
  }
  return (data ?? []).map(paraTarefa)
}

export function criarTarefasRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): TarefasRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    membros: (casaId) => listarMembros(usuarioDb, casaId),
    async tarefa(casaId, id) {
      const { data, error } = await servicoDb.from('quadro_tarefas').select(COLUNAS_TAREFA).eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler a tarefa', error)
      return data ? paraTarefa(data) : null
    },
    async contarAbertas(casaId) {
      const { count, error } = await servicoDb.from('quadro_tarefas').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).is('conferida_em', null)
      if (error) falha('contar as tarefas', error)
      return count ?? 0
    },
    async criar(casaId, criadoPor, responsavelId, d) {
      const { error } = await servicoDb
        .from('quadro_tarefas')
        .insert({ casa_id: casaId, criado_por: criadoPor, responsavel_id: responsavelId, titulo: d.titulo, materia: d.materia, prazo: d.prazo, repete_semanal: d.repeteSemanal, privada: d.privada, origem_id: d.origemId })
      // A tarefa da semana seguinte já existir (índice único em origem_id) não é erro: outra conferência chegou primeiro.
      if (error && !(d.origemId && error.code === '23505')) falha('criar a tarefa', error)
    },
    async definirFeita(casaId, id, feitaEm) {
      const { data, error } = await servicoDb.from('quadro_tarefas').update({ feita_em: feitaEm }).eq('casa_id', casaId).eq('id', id).is('conferida_em', null).select('id')
      if (error) falha('marcar a tarefa', error)
      return (data?.length ?? 0) > 0
    },
    async conferir(casaId, id, quem, quando, feitaEm) {
      let q = servicoDb.from('quadro_tarefas').update({ conferida_em: quando, conferida_por: quem, ...(feitaEm ? { feita_em: feitaEm } : {}) }).eq('casa_id', casaId).eq('id', id).is('conferida_em', null)
      // Conferência de um adulto exige tarefa já feita; o adulto que fecha a própria tarefa grava as duas datas juntas.
      if (!feitaEm) q = q.not('feita_em', 'is', null)
      const { data, error } = await q.select('id')
      if (error) falha('conferir a tarefa', error)
      return (data?.length ?? 0) > 0
    },
    async atualizar(casaId, id, d) {
      const { data, error } = await servicoDb
        .from('quadro_tarefas')
        .update({ titulo: d.titulo, materia: d.materia, prazo: d.prazo, repete_semanal: d.repeteSemanal, privada: d.privada, responsavel_id: d.responsavelId })
        .eq('casa_id', casaId)
        .eq('id', id)
        .is('conferida_em', null)
        .select('id')
      if (error) falha('editar a tarefa', error)
      return (data?.length ?? 0) > 0
    },
    async definirPrivada(casaId, id, privada) {
      const { data, error } = await servicoDb.from('quadro_tarefas').update({ privada }).eq('casa_id', casaId).eq('id', id).is('conferida_em', null).select('id')
      if (error) falha('mudar quem vê a tarefa', error)
      return (data?.length ?? 0) > 0
    },
    async apagar(casaId, id) {
      const { error } = await servicoDb.from('quadro_tarefas').delete().eq('casa_id', casaId).eq('id', id)
      if (error) falha('apagar a tarefa', error)
    },
  }
}

// ---- lembretes ----

export const COLUNAS_LEMBRETE = 'id, responsavel_id, criado_por, titulo, dia, ancora, hora, repete, da_familia, feito_em'

export const paraLembrete = (l: Record<string, unknown>): Lembrete => ({
  id: String(l.id),
  responsavelId: String(l.responsavel_id),
  criadoPor: l.criado_por === null ? null : String(l.criado_por),
  titulo: String(l.titulo),
  dia: String(l.dia),
  ancora: String(l.ancora),
  hora: hora(l.hora),
  repete: String(l.repete) as Lembrete['repete'],
  daFamilia: Boolean(l.da_familia),
  feitoEm: l.feito_em === null ? null : String(l.feito_em),
})

// Os lembretes que a pessoa enxerga pelo RLS: os da família (todos, inclusive o tablet) e os pessoais dela. Os feitos antes de `feitosDesde` ficam de fora.
export async function listarLembretes(db: SupabaseClient, casaId: string, feitosDesde: string): Promise<Lembrete[]> {
  const { data, error } = await db
    .from('quadro_lembretes')
    .select(COLUNAS_LEMBRETE)
    .eq('casa_id', casaId)
    .or(`feito_em.is.null,feito_em.gte.${feitosDesde}`)
    .order('dia', { ascending: true })
    .limit(1000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler os lembretes', error)
  }
  return (data ?? []).map(paraLembrete)
}

export function criarLembretesRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): LembretesRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    membros: (casaId) => listarMembros(usuarioDb, casaId),
    async lembrete(casaId, id) {
      const { data, error } = await servicoDb.from('quadro_lembretes').select(COLUNAS_LEMBRETE).eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o lembrete', error)
      return data ? paraLembrete(data) : null
    },
    async contarAbertos(casaId) {
      const { count, error } = await servicoDb.from('quadro_lembretes').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).is('feito_em', null)
      if (error) falha('contar os lembretes', error)
      return count ?? 0
    },
    async criar(casaId, criadoPor, responsavelId, d) {
      const { error } = await servicoDb
        .from('quadro_lembretes')
        .insert({ casa_id: casaId, criado_por: criadoPor, responsavel_id: responsavelId, titulo: d.titulo, dia: d.dia, ancora: d.dia, hora: d.hora, repete: d.repete, da_familia: d.daFamilia })
      if (error) falha('criar o lembrete', error)
    },
    async atualizar(casaId, id, d) {
      const { data, error } = await servicoDb
        .from('quadro_lembretes')
        .update({ titulo: d.titulo, dia: d.dia, ancora: d.dia, hora: d.hora, repete: d.repete, da_familia: d.daFamilia, responsavel_id: d.responsavelId })
        .eq('casa_id', casaId)
        .eq('id', id)
        .is('feito_em', null)
        .select('id')
      if (error) falha('editar o lembrete', error)
      return (data?.length ?? 0) > 0
    },
    async concluir(casaId, id, quando) {
      const { data, error } = await servicoDb.from('quadro_lembretes').update({ feito_em: quando }).eq('casa_id', casaId).eq('id', id).is('feito_em', null).select('id')
      if (error) falha('marcar o lembrete', error)
      return (data?.length ?? 0) > 0
    },
    async avancar(casaId, id, diaAtual, proximoDia) {
      const { data, error } = await servicoDb.from('quadro_lembretes').update({ dia: proximoDia }).eq('casa_id', casaId).eq('id', id).eq('dia', diaAtual).is('feito_em', null).select('id')
      if (error) falha('passar o lembrete para a próxima vez', error)
      return (data?.length ?? 0) > 0
    },
    async desfazer(casaId, id) {
      const { data, error } = await servicoDb.from('quadro_lembretes').update({ feito_em: null }).eq('casa_id', casaId).eq('id', id).not('feito_em', 'is', null).select('id')
      if (error) falha('desfazer o lembrete', error)
      return (data?.length ?? 0) > 0
    },
    async apagar(casaId, id) {
      const { error } = await servicoDb.from('quadro_lembretes').delete().eq('casa_id', casaId).eq('id', id)
      if (error) falha('apagar o lembrete', error)
    },
  }
}
