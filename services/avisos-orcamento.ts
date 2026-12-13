import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { avisoDeEstouro, eventosDeOrcamento, linhaDoResumoDeOrcamento, type EventoDeOrcamento } from '@/lib/financas/avisos-orcamento'
import type { FolhaDeGasto, TetosDoOrcamento } from '@/lib/muse/orcamento'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { AvisoSeparado, CasaParaAvisar } from './avisos-cartao'
import type { Envio } from './avisos-compromissos'

// Avisos de orçamento no celular (docs/passagem-avisos-cartao-orcamento.md, PR 3). Sem banco e sem rede aqui: tudo entra por interface.
// - "Estourou": na hora (depois de um lançamento, de uma importação ou de uma leitura do banco) e, como rede de segurança, às 8h.
// - "Perto do teto": só no resumo das 8h.
// Quem recebe: os ADULTOS da casa que mantêm ligada a chave "Cartão e orçamento" (Família avisa os dois; Meu avisa só o dono). Filho e tablet nunca.
// O valor só aparece para quem mantém ligado "Mostrar valores". Só o mês atual conta.

export type DadosDeOrcamento = { folhas: FolhaDeGasto[]; tetos: TetosDoOrcamento }

export interface AvisosOrcamentoRepo {
  // Casas em que pelo menos um adulto tem o aviso ligado no celular (as outras nem são lidas).
  casas(): Promise<CasaParaAvisar[]>
  // Uma casa só (depois de um lançamento): os adultos dela, ou nulo se ninguém tem o aviso ligado.
  casa(casaId: string): Promise<CasaParaAvisar | null>
  // Gasto do mês por categoria e os tetos de UMA casa, sem presente oculto. Se falhar, só essa casa fica sem aviso.
  dados(casaId: string, hoje: string): Promise<DadosDeOrcamento>
  preferencias(): Promise<Map<string, PreferenciasDeAviso>>
  // Grava o que vai ser avisado e devolve SÓ o que era novo (é isso que garante "um aviso por limiar no mês").
  reservar(envios: Envio[]): Promise<Envio[]>
}

export type ResultadoDeOrcamento = {
  // Avisos de "estourou": saem logo, um por pessoa (ou grupo de pessoas com o mesmo texto).
  separados: AvisoSeparado[]
  // Frase para o resumo das 8h, por pessoa (orçamento perto do teto).
  resumo: Map<string, string[]>
}

const querOrcamento = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => (prefs.get(userId) ?? PREFERENCIAS_PADRAO).cartao
const querValor = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => (prefs.get(userId) ?? PREFERENCIAS_PADRAO).valores

// Cada pessoa recebe só o que era novo para ela; quem tem o mesmo texto entra no mesmo aviso.
function juntarPorTexto(porPessoa: Map<string, Aviso>, saida: AvisoSeparado[]): void {
  const grupos = new Map<string, AvisoSeparado>()
  for (const [userId, aviso] of porPessoa) {
    const k = JSON.stringify([aviso.titulo, aviso.corpo])
    const atual = grupos.get(k)
    if (atual) atual.userIds.push(userId)
    else grupos.set(k, { userIds: [userId], aviso })
  }
  saida.push(...grupos.values())
}

async function avaliarCasa(
  repo: AvisosOrcamentoRepo,
  casa: CasaParaAvisar,
  hoje: string,
  prefs: ReadonlyMap<string, PreferenciasDeAviso>,
  comPerto: boolean,
  resultado: ResultadoDeOrcamento,
): Promise<void> {
  const quem = casa.adultos.filter((u) => querOrcamento(prefs, u))
  if (quem.length === 0) return
  const dados = await repo.dados(casa.casaId, hoje)
  const todos = eventosDeOrcamento({ casaId: casa.casaId, mes: hoje.slice(0, 7), folhas: dados.folhas, tetos: dados.tetos })
  const eventos = todos.filter((v) => v.tipo === 'estourou' || comPerto)
  if (eventos.length === 0) return

  const novos = await repo.reservar(eventos.flatMap((v) => quem.map((userId) => ({ userId, chave: v.chave }))))
  const chaveDe = new Map(eventos.map((v) => [v.chave, v]))
  const novosPorPessoa = new Map<string, EventoDeOrcamento[]>()
  for (const n of novos) {
    const ev = chaveDe.get(n.chave)
    if (ev) novosPorPessoa.set(n.userId, [...(novosPorPessoa.get(n.userId) ?? []), ev])
  }

  const estouros = new Map<string, Aviso>()
  for (const [userId, evs] of novosPorPessoa) {
    const aviso = avisoDeEstouro(evs, querValor(prefs, userId))
    if (aviso) estouros.set(userId, aviso)
    const linha = linhaDoResumoDeOrcamento(evs)
    if (linha) resultado.resumo.set(userId, [...(resultado.resumo.get(userId) ?? []), linha])
  }
  juntarPorTexto(estouros, resultado.separados)
}

// Rotina das 8h: todas as casas com aviso ligado. Estourou que ainda não foi avisado sai agora; perto do teto vai para o resumo.
export async function montarAvisosDeOrcamento(repo: AvisosOrcamentoRepo, hoje: string): Promise<ResultadoDeOrcamento> {
  const resultado: ResultadoDeOrcamento = { separados: [], resumo: new Map() }
  const casas = await repo.casas()
  if (casas.length === 0) return resultado
  const prefs = await repo.preferencias()
  for (const casa of casas) {
    try {
      await avaliarCasa(repo, casa, hoje, prefs, true, resultado)
    } catch (e) {
      // Uma casa com leitura falha não derruba as outras.
      console.error('Falha nos avisos de orçamento de uma casa:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  return resultado
}

// Depois de um lançamento, de uma importação ou de uma leitura do banco: só o "estourou" e só daquela casa.
// "Perto do teto" não é reservado aqui, para continuar indo ao resumo das 8h.
export async function avisarEstourosDaCasa(repo: AvisosOrcamentoRepo, casaId: string, hoje: string): Promise<AvisoSeparado[]> {
  const resultado: ResultadoDeOrcamento = { separados: [], resumo: new Map() }
  const casa = await repo.casa(casaId)
  if (!casa) return []
  await avaliarCasa(repo, casa, hoje, await repo.preferencias(), false, resultado)
  return resultado.separados
}

// ---- Janela de 2 minutos (PR 4) ----
// Lançar vários gastos em sequência não pode reler 3 meses de lançamentos a cada um. A primeira chamada de cada janela
// reserva a vaga (no banco, porque cada pedido roda numa execução diferente), espera a janela acabar e confere UMA vez,
// já com todos os gastos lançados nela. As demais chamadas da mesma janela não fazem nada: a conferência do fim as cobre.
// A vaga fica numa chave "janela:orc:..." (fora do prefixo "cartao:"), que a faxina de 7 dias apaga.
export const JANELA_DO_AVISO_MS = 2 * 60 * 1000
export const PREFIXO_DAS_CHAVES_DE_JANELA = 'janela:orc:'
const FOLGA_DA_JANELA_MS = 1000

export type RelogioDaJanela = { agora(): number; esperar(ms: number): Promise<void>; hoje(): string }

export async function avisarEstourosDepoisDaJanela(repo: AvisosOrcamentoRepo, casaId: string, relogio: RelogioDaJanela): Promise<AvisoSeparado[]> {
  const casa = await repo.casa(casaId)
  if (!casa || casa.adultos.length === 0) return []
  const janela = Math.floor(relogio.agora() / JANELA_DO_AVISO_MS)
  const vaga = await repo.reservar([{ userId: casa.adultos[0], chave: `${PREFIXO_DAS_CHAVES_DE_JANELA}${casaId}:${janela}` }])
  if (vaga.length === 0) return []
  await relogio.esperar(Math.max(0, (janela + 1) * JANELA_DO_AVISO_MS - relogio.agora()) + FOLGA_DA_JANELA_MS)
  // O dia é lido depois da espera: uma janela que cruza a meia-noite confere o mês certo.
  return avisarEstourosDaCasa(repo, casaId, relogio.hoje())
}
