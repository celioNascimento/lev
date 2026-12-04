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
