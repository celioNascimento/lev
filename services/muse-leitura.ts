import { achadosGuardados, validadeDaLeitura, validarLeitura, type Achado } from '@/lib/muse/leitura'

// A Leitura do Muse (docs/passagem-analises-solucoes.md, PR 2). Sem banco e sem rede aqui: tudo entra pela interface.
// A chave, a pessoa e a casa vêm da chave autenticada, nunca do corpo. O Muse só GRAVA; quem lê é o dono, pela sessão.

export type NovaLeitura = { userId: string; casaId: string; chaveId: string; achados: Achado[]; enviadaEm: Date; expiraEm: Date }
export type LeituraGuardada = { achados: Achado[]; enviadaEm: string; expiraEm: string }

export interface LeituraRepo {
  // Substitui a leitura anterior da pessoa (uma por pessoa).
  gravar(l: NovaLeitura): Promise<void>
  // Só a que ainda vale; a vencida é apagada e devolve nulo.
  ler(userId: string, agora: Date): Promise<LeituraGuardada | null>
}

export type ResultadoDaLeitura = { ok: true; achados: number; expiraEm: string } | { ok: false; status: 400; erro: 'pedido-invalido'; detalhe: string }

export async function receberLeitura(repo: LeituraRepo, ctx: { userId: string; casaId: string; chaveId: string }, corpo: unknown, agora: Date): Promise<ResultadoDaLeitura> {
  const v = validarLeitura(corpo)
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  const expiraEm = validadeDaLeitura(agora)
  await repo.gravar({ ...ctx, achados: v.valor, enviadaEm: agora, expiraEm })
  return { ok: true, achados: v.valor.length, expiraEm: expiraEm.toISOString() }
}

// O que a tela mostra: só o que ainda vale e está no formato certo.
export async function lerLeituraDoMuse(repo: LeituraRepo, userId: string, agora: Date): Promise<LeituraGuardada | null> {
  try {
    const l = await repo.ler(userId, agora)
    if (!l) return null
    const achados = achadosGuardados(l.achados)
    return achados.length > 0 ? { ...l, achados } : null
  } catch (e) {
    // A leitura do Muse nunca derruba a tela de análises.
    console.error('Falha ao ler a leitura do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return null
  }
}
