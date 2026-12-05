import { GRUPOS } from '@/lib/financas/categorias'
import { normalizarTexto } from '@/lib/financas/classificar'
import { validarGrupo, validarSub, validarValor } from '@/lib/financas/validar'
import type { RespostaAcao } from './personalizacao'

// Tetos mensais por categoria e por subcategoria. A tela de Orçamentos grava vários de uma vez.
// Fala com o banco só pela interface OrcamentosRepo, para testar sem rede.

export type ItemOrcamento = { grupo: string; sub: string | null; teto: number }

export interface OrcamentosRepo {
  // Casa de quem está logado (só responde para membro com segundo fator).
  obterCasaId(): Promise<string | null>
  salvarTetosGrupo(casaId: string, itens: { grupo: string; teto: number }[]): Promise<void>
  salvarTetosSub(casaId: string, itens: { grupo: string; sub: string; teto: number }[]): Promise<void>
  removerTetoSub(casaId: string, grupo: string, sub: string): Promise<void>
  // Guarda que a linha foi excluída da tela (sub nulo = a categoria inteira, com as subcategorias) e apaga os tetos dela.
  excluirLinha(casaId: string, grupo: string, sub: string | null): Promise<void>
  // Desfaz a exclusão da linha, se houver (sub nulo = a categoria). Repetir é seguro.
  desfazerExclusao(casaId: string, grupo: string, sub: string | null): Promise<void>
  categoriaExcluida(casaId: string, grupo: string): Promise<boolean>
  // As categorias que existem: as do Levia e as que a pessoa criou.
  categoriasExistentes(): Promise<string[]>
  criarCategoria(casaId: string, nome: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
// Mais que isso não é uso normal da tela (uma casa tem dezenas de categorias e subcategorias).
const MAX_ITENS = 300

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar orçamentos:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// Valida tudo antes de gravar qualquer coisa: se uma linha estiver errada, nada é salvo.
// Linhas repetidas (mesma categoria e subcategoria) ficam com a última.
export function validarItens(entrada: unknown): { ok: true; itens: ItemOrcamento[] } | { ok: false; erro: string } {
  if (!Array.isArray(entrada) || entrada.length === 0) return { ok: false, erro: 'Não há nenhum teto para salvar.' }
  if (entrada.length > MAX_ITENS) return { ok: false, erro: 'São tetos demais de uma vez. Salve em partes.' }
  const unicos = new Map<string, ItemOrcamento>()
  for (const bruto of entrada) {
    if (typeof bruto !== 'object' || bruto === null) return { ok: false, erro: 'Há uma linha inválida.' }
    const linha = bruto as { grupo?: unknown; sub?: unknown; teto?: unknown }
    const grupo = validarGrupo(linha.grupo)
    if (!grupo.ok) return grupo
    const sub = validarSub(linha.sub)
    if (!sub.ok) return sub
    const teto = validarValor(linha.teto)
    if (!teto.ok) return { ok: false, erro: `${sub.valor ? `${grupo.valor} › ${sub.valor}` : grupo.valor}: ${teto.erro}` }
    unicos.set(`${grupo.valor}\u0000${sub.valor ?? ''}`, { grupo: grupo.valor, sub: sub.valor, teto: teto.valor })
  }
  return { ok: true, itens: [...unicos.values()] }
}

export function salvarOrcamentos(repo: OrcamentosRepo, entrada: { itens: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const v = validarItens(entrada.itens)
    if (!v.ok) return v
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const grupos = v.itens.filter((i) => i.sub === null).map((i) => ({ grupo: i.grupo, teto: i.teto }))
    const subs = v.itens.flatMap((i) => (i.sub === null ? [] : [{ grupo: i.grupo, sub: i.sub, teto: i.teto }]))
    // Cada gravação é repetível sem estragar nada: se uma falhar no meio, tocar em salvar de novo termina o serviço.
    if (grupos.length > 0) await repo.salvarTetosGrupo(casaId, grupos)
    if (subs.length > 0) await repo.salvarTetosSub(casaId, subs)
    return { ok: true, afetadas: v.itens.length }
  })
}

export function removerOrcamentoSub(repo: OrcamentosRepo, e: { grupo: unknown; sub: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const grupo = validarGrupo(e.grupo)
    if (!grupo.ok) return grupo
    const sub = validarSub(e.sub)
    if (!sub.ok) return sub
    if (sub.valor === null) return { ok: false, erro: 'Escolha a subcategoria.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.removerTetoSub(casaId, grupo.valor, sub.valor)
    return { ok: true }
  })
}

// Exclui uma linha da tela de Orçamentos: a categoria (com as subcategorias dela) ou só uma subcategoria. Some da lista, mesmo com média,
// e o teto salvo vai junto. Os gastos e a categoria em si não mudam. Repetir a chamada é seguro.
export function excluirOrcamentoLinha(repo: OrcamentosRepo, e: { grupo: unknown; sub?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const grupo = validarGrupo(e.grupo)
    if (!grupo.ok) return grupo
    const sub = validarSub(e.sub)
    if (!sub.ok) return sub
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.excluirLinha(casaId, grupo.valor, sub.valor)
    return { ok: true }
  })
}

// Inclui uma linha na tela de Orçamentos, já com o teto. Categoria nova vira uma categoria de verdade (a mesma de Categorias); se o nome já
// existe (inclusive uma que foi excluída da lista), só volta para a lista com o teto. Subcategoria nova é só o teto dentro da categoria.
// Repetir a chamada é seguro: cada passo pode ser refeito.
export function incluirOrcamentoLinha(repo: OrcamentosRepo, e: { grupo: unknown; sub?: unknown; teto: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const grupo = validarGrupo(e.grupo)
    if (!grupo.ok) return grupo
    const sub = validarSub(e.sub)
    if (!sub.ok) return sub
    const teto = validarValor(e.teto)
    if (!teto.ok) return { ok: false, erro: `${sub.valor ? `${grupo.valor} › ${sub.valor}` : grupo.valor}: ${teto.erro}` }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO

    if (sub.valor !== null) {
      if (await repo.categoriaExcluida(casaId, grupo.valor)) return { ok: false, erro: 'Essa categoria está excluída da lista. Inclua a categoria antes.' }
      await repo.desfazerExclusao(casaId, grupo.valor, sub.valor)
      await repo.salvarTetosSub(casaId, [{ grupo: grupo.valor, sub: sub.valor, teto: teto.valor }])
      return { ok: true }
    }

    const existentes = [...GRUPOS, ...(await repo.categoriasExistentes())]
    // Nome igual (sem olhar maiúsculas e acentos) a uma categoria que já existe: vale o nome dela.
    const existente = existentes.find((c) => normalizarTexto(c) === normalizarTexto(grupo.valor))
    const nome = existente ?? grupo.valor
    if (!existente) await repo.criarCategoria(casaId, nome)
    await repo.desfazerExclusao(casaId, nome, null)
    await repo.salvarTetosGrupo(casaId, [{ grupo: nome, teto: teto.valor }])
    return { ok: true }
  })
}
