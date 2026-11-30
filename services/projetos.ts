import { normalizarTexto } from '@/lib/financas/classificar'
import { validarValor } from '@/lib/financas/validar'
import { MAX_LINKS_POR_ENVIO, MAX_LINKS_POR_ITEM, validarLinhaLink, type LinkValido } from '@/lib/projetos/links'
import { validarMesPrevisto, validarNomeItem, validarNotaMes, validarNomeProjeto, validarObservacaoProjeto, validarStatusProjeto, validarTipoProjeto } from '@/lib/projetos/validar'
import type { StatusProjeto, TipoProjeto } from '@/lib/projetos/tipos'
import type { RespostaAcao } from './personalizacao'

// Regras de negócio dos projetos. Fala com o banco só pela interface ProjetosRepo, para testar sem rede.
// Nada aqui mexe nas movimentações do banco: projeto e orçamento são só planejamento.

export type ProjetosRepo = {
  // Casa de quem está logado (só responde para quem é da casa e passou pelo segundo fator).
  obterCasaId(): Promise<string | null>
  // Conferem, com o login da pessoa (RLS), que o projeto ou item existe e é da casa dela.
  projetoVisivel(id: string): Promise<boolean>
  itemVisivel(id: string): Promise<boolean>
  // Nomes dos itens do projeto, para não repetir.
  nomesDosItens(projetoId: string): Promise<string[]>
  criarProjeto(casaId: string, e: { nome: string; tipo: TipoProjeto; observacao: string | null }): Promise<string>
  atualizarProjeto(id: string, e: { nome: string; status: StatusProjeto; observacao: string | null }): Promise<void>
  apagarProjeto(id: string): Promise<void>
  criarItem(casaId: string, projetoId: string, nome: string): Promise<string>
  apagarItem(id: string): Promise<void>
  salvarPrevisto(casaId: string, itemId: string, mes: string, valor: number): Promise<void>
  removerPrevisto(itemId: string, mes: string): Promise<void>
  linkVisivel(id: string): Promise<boolean>
  contarLinksDoItem(itemId: string): Promise<number>
  criarLinks(casaId: string, itemId: string, links: LinkValido[]): Promise<void>
  // Preço do link (nulo = sem preço) ou null se o link não existe/não é da casa (confere com o login, RLS).
  obterLink(id: string): Promise<{ preco: number | null } | null>
  marcarLinkEscolhido(id: string, escolhido: boolean): Promise<void>
  apagarLink(id: string): Promise<void>
  salvarNotaMes(casaId: string, projetoId: string, mes: string, nota: string): Promise<void>
  removerNotaMes(projetoId: string, mes: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ENCONTRADO_PROJETO: RespostaAcao = { ok: false, erro: 'Projeto não encontrado.' }
const NAO_ENCONTRADO_ITEM: RespostaAcao = { ok: false, erro: 'Item não encontrado.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAX_ITENS_POR_PROJETO = 50

const ehId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar o projeto:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// Resposta de criarProjeto: no sucesso traz o id do projeto novo (a tela abre direto nele).
export type RespostaCriarProjeto = { ok: true; id: string } | { ok: false; erro: string }

export async function criarProjeto(repo: ProjetosRepo, e: { nome: unknown; tipo: unknown; observacao?: unknown }): Promise<RespostaCriarProjeto> {
  let id = ''
  const r = await tentar(async () => {
    const nome = validarNomeProjeto(e.nome)
    if (!nome.ok) return nome
    const tipo = validarTipoProjeto(e.tipo)
    if (!tipo.ok) return tipo
    const observacao = validarObservacaoProjeto(e.observacao)
    if (!observacao.ok) return observacao
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    id = await repo.criarProjeto(casaId, { nome: nome.valor, tipo: tipo.valor, observacao: observacao.valor })
    return { ok: true }
  })
  return r.ok ? { ok: true, id } : r
}

export function atualizarProjeto(repo: ProjetosRepo, e: { id: unknown; nome: unknown; status: unknown; observacao?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return NAO_ENCONTRADO_PROJETO
    const nome = validarNomeProjeto(e.nome)
    if (!nome.ok) return nome
    const status = validarStatusProjeto(e.status)
    if (!status.ok) return status
    const observacao = validarObservacaoProjeto(e.observacao)
    if (!observacao.ok) return observacao
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.projetoVisivel(e.id))) return NAO_ENCONTRADO_PROJETO
    await repo.atualizarProjeto(e.id, { nome: nome.valor, status: status.valor, observacao: observacao.valor })
    return { ok: true }
  })
}

// Apagar o projeto leva junto os itens e o previsto dele. Nunca toca nas movimentações do banco.
export function apagarProjeto(repo: ProjetosRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(id)) return NAO_ENCONTRADO_PROJETO
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.projetoVisivel(id))) return NAO_ENCONTRADO_PROJETO
    await repo.apagarProjeto(id)
    return { ok: true }
  })
}

export function criarItem(repo: ProjetosRepo, e: { projetoId: unknown; nome: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.projetoId)) return NAO_ENCONTRADO_PROJETO
    const nome = validarNomeItem(e.nome)
    if (!nome.ok) return nome
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.projetoVisivel(e.projetoId))) return NAO_ENCONTRADO_PROJETO
    const existentes = await repo.nomesDosItens(e.projetoId)
    if (existentes.length >= MAX_ITENS_POR_PROJETO) return { ok: false, erro: `Um projeto pode ter até ${MAX_ITENS_POR_PROJETO} itens.` }
    if (existentes.some((n) => normalizarTexto(n) === normalizarTexto(nome.valor))) return { ok: false, erro: 'Já existe um item com esse nome neste projeto.' }
    await repo.criarItem(casaId, e.projetoId, nome.valor)
    return { ok: true }
  })
}

export function apagarItem(repo: ProjetosRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(id)) return NAO_ENCONTRADO_ITEM
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.itemVisivel(id))) return NAO_ENCONTRADO_ITEM
    await repo.apagarItem(id)
    return { ok: true }
  })
}

// Define quanto se planeja gastar no item naquele mês. Repetir o mês troca o valor.
export function salvarPrevisto(repo: ProjetosRepo, e: { itemId: unknown; mes: unknown; valor: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.itemId)) return NAO_ENCONTRADO_ITEM
    const mes = validarMesPrevisto(e.mes)
    if (!mes.ok) return mes
    const valor = validarValor(e.valor)
    if (!valor.ok) return valor
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.itemVisivel(e.itemId))) return NAO_ENCONTRADO_ITEM
    await repo.salvarPrevisto(casaId, e.itemId, mes.valor, valor.valor)
    return { ok: true }
  })
}

export function removerPrevisto(repo: ProjetosRepo, e: { itemId: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.itemId)) return NAO_ENCONTRADO_ITEM
    const mes = validarMesPrevisto(e.mes)
    if (!mes.ok) return mes
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.itemVisivel(e.itemId))) return NAO_ENCONTRADO_ITEM
    await repo.removerPrevisto(e.itemId, mes.valor)
    return { ok: true }
  })
}

// Guarda de uma vez as linhas de link preenchidas de um item. Se alguma linha estiver errada, nada é salvo
// e a mensagem diz qual linha corrigir. O preço é só referência: não mexe no previsto.
export function adicionarLinks(repo: ProjetosRepo, e: { itemId: unknown; links: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.itemId)) return NAO_ENCONTRADO_ITEM
    if (!Array.isArray(e.links) || e.links.length === 0) return { ok: false, erro: 'Preencha ao menos um link.' }
    if (e.links.length > MAX_LINKS_POR_ENVIO) return { ok: false, erro: `Salve até ${MAX_LINKS_POR_ENVIO} links por vez.` }
    const validos: LinkValido[] = []
    for (const [i, l] of e.links.entries()) {
      const r = validarLinhaLink(l && typeof l === 'object' ? (l as { titulo: unknown; url: unknown; preco?: unknown }) : { titulo: '', url: '' })
      if (!r.ok) return { ok: false, erro: e.links.length > 1 ? `Link ${i + 1}: ${r.erro}` : r.erro }
      validos.push(r.valor)
    }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.itemVisivel(e.itemId))) return NAO_ENCONTRADO_ITEM
    if ((await repo.contarLinksDoItem(e.itemId)) + validos.length > MAX_LINKS_POR_ITEM) return { ok: false, erro: `Um item pode ter até ${MAX_LINKS_POR_ITEM} links.` }
    await repo.criarLinks(casaId, e.itemId, validos)
    return { ok: true }
  })
}

// Marca ou desmarca uma opção (link) para a soma do projeto. Só dá para escolher opção que tenha preço.
export function escolherLink(repo: ProjetosRepo, e: { id: unknown; escolhido: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.id)) return { ok: false, erro: 'Link não encontrado.' }
    if (typeof e.escolhido !== 'boolean') return { ok: false, erro: 'Escolha entre marcar ou desmarcar.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    const link = await repo.obterLink(e.id)
    if (!link) return { ok: false, erro: 'Link não encontrado.' }
    if (e.escolhido && link.preco === null) return { ok: false, erro: 'Só dá para escolher uma opção que tenha preço.' }
    await repo.marcarLinkEscolhido(e.id, e.escolhido)
    return { ok: true }
  })
}

export function apagarLink(repo: ProjetosRepo, id: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(id)) return { ok: false, erro: 'Link não encontrado.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.linkVisivel(id))) return { ok: false, erro: 'Link não encontrado.' }
    await repo.apagarLink(id)
    return { ok: true }
  })
}

// Nota livre de um mês do plano. Nota vazia remove a nota daquele mês.
export function salvarNotaMes(repo: ProjetosRepo, e: { projetoId: unknown; mes: unknown; nota: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!ehId(e.projetoId)) return NAO_ENCONTRADO_PROJETO
    const mes = validarMesPrevisto(e.mes)
    if (!mes.ok) return mes
    const nota = validarNotaMes(e.nota)
    if (!nota.ok) return nota
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.projetoVisivel(e.projetoId))) return NAO_ENCONTRADO_PROJETO
    if (nota.valor === null) await repo.removerNotaMes(e.projetoId, mes.valor)
    else await repo.salvarNotaMes(casaId, e.projetoId, mes.valor, nota.valor)
    return { ok: true }
  })
}
