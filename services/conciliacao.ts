import { mensagemDaConciliacao, type Herda } from '@/lib/financas/conciliacao-erros'
import type { ParRecusado } from '@/lib/financas/pares-manual-banco'

// Juntar o lançamento feito à mão com o do banco quando são o mesmo gasto (docs/passagem-conciliacao-manual-banco.md).
// Só regras e tradução de erros; o banco entra pelo repositório. Nada se junta sozinho: sempre a pessoa confirma, e
// antes dá para pedir uma prévia que não grava nada. Quem decide se pode juntar é a função do banco (tudo ou nada).

export type ResultadoConsolidar = { ok: true; executado: boolean; herda: Herda } | { ok: false; codigo: string }

export type Ligacoes = {
  recusados: ParRecusado[]
  // Lançamentos do banco que já absorveram um manual.
  bancoLigados: string[]
  // Lançamentos manuais que uma conta a pagar já cuida (pagamento em dinheiro ou origem da conta).
  manuaisLigados: string[]
}

export type ConciliacaoRepo = {
  // Casa do lançamento manual, lida pelo login da pessoa (RLS: só as casas dela, com segundo fator). null = não enxerga.
  // Vale em "Tudo" também: o lançamento já pertence a uma casa e a função do banco confere se o outro é da mesma.
  casaDoManual(manualId: string): Promise<string | null>
  // Os dois lançamentos são visíveis para a pessoa (RLS); um é manual e o outro não.
  parValido(manualId: string, bancoId: string): Promise<boolean>
  // Chama a função do banco. `executar = false` só devolve o que seria herdado. Erros esperados voltam como `codigo`.
  consolidar(casaId: string, manualId: string, bancoId: string, executar: boolean): Promise<ResultadoConsolidar>
  recusar(casaId: string, manualId: string, bancoId: string): Promise<void>
  // Tudo o que a pessoa enxerga (RLS), de todos os espaços.
  ligacoes(): Promise<Ligacoes>
}

export type RespostaConciliacao = { ok: true; executado: boolean; herda: Herda } | { ok: false; erro: string; codigo?: string }
export type RespostaRecusa = { ok: true } | { ok: false; erro: string }

const NAO_AUTORIZADO = { ok: false as const, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

type Entrada = { manualId: unknown; bancoId: unknown }

async function tentar<T>(f: () => Promise<T>, quandoFalha: T): Promise<T> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao conciliar lançamentos:', e instanceof Error ? e.message : 'erro desconhecido')
    return quandoFalha
  }
}

const FALHA_GERAL = { ok: false as const, erro: mensagemDaConciliacao(undefined) }

async function rodar(repo: ConciliacaoRepo, e: Entrada, executar: boolean): Promise<RespostaConciliacao> {
  if (!idValido(e.manualId) || !idValido(e.bancoId) || e.manualId === e.bancoId) return { ok: false, erro: mensagemDaConciliacao('invalido:lancamentos'), codigo: 'invalido:lancamentos' }
  const casaId = await repo.casaDoManual(e.manualId)
  if (!casaId) return NAO_AUTORIZADO
  if (!(await repo.parValido(e.manualId, e.bancoId))) return { ok: false, erro: mensagemDaConciliacao('nao_encontrado:manual'), codigo: 'nao_encontrado:manual' }
  const r = await repo.consolidar(casaId, e.manualId, e.bancoId, executar)
  if (!r.ok) return { ok: false, erro: mensagemDaConciliacao(r.codigo), codigo: r.codigo }
  return r
}

// O que aconteceria se juntasse (não grava nada). Serve para a confirmação mostrar o que o do banco herda.
export const previaConsolidacao = (repo: ConciliacaoRepo, e: Entrada): Promise<RespostaConciliacao> => tentar(() => rodar(repo, e, false), FALHA_GERAL)

// "É o mesmo": fica o do banco, que herda o do manual; o manual é apagado. Tudo ou nada.
export const consolidarPar = (repo: ConciliacaoRepo, e: Entrada): Promise<RespostaConciliacao> => tentar(() => rodar(repo, e, true), FALHA_GERAL)

// "São dois": o Levia não pergunta de novo sobre este par.
export function recusarPar(repo: ConciliacaoRepo, e: Entrada): Promise<RespostaRecusa> {
  return tentar<RespostaRecusa>(async () => {
    if (!idValido(e.manualId) || !idValido(e.bancoId) || e.manualId === e.bancoId) return { ok: false, erro: mensagemDaConciliacao('invalido:lancamentos') }
    const casaId = await repo.casaDoManual(e.manualId)
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.parValido(e.manualId, e.bancoId))) return { ok: false, erro: mensagemDaConciliacao('nao_encontrado:manual') }
    await repo.recusar(casaId, e.manualId, e.bancoId)
    return { ok: true }
  }, FALHA_GERAL)
}

// Para o loader: o que o pareamento precisa saber além das transações. Com falha, volta vazio (a tela abre sem as ligações).
export async function lerLigacoes(repo: ConciliacaoRepo): Promise<Ligacoes> {
  return tentar(() => repo.ligacoes(), { recusados: [], bancoLigados: [], manuaisLigados: [] })
}
