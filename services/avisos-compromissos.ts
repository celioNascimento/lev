import { somarDias } from '@/lib/quadro/agenda'
import {
  avisosDaVespera,
  avisosDeUmaHoraAntes,
  itensDoResumoPorPessoa,
  naJanelaDaVespera,
  PREFERENCIAS_PADRAO,
  type Agora,
  type AvisoParaPessoa,
  type CompromissoParaAvisar,
  type ItemDoAviso,
  type PreferenciasDeAviso,
} from '@/lib/quadro/avisos-compromissos'
import type { ItensDaCasa } from '@/lib/quadro/avisos-casa'
import { montarItensDaCasa, type AvisosCasaRepo } from './avisos-casa'
import type { Avisar } from './quadro-avisos'

// Aviso dos compromissos no celular. Sem banco e sem rede aqui: tudo entra por interfaces, para testar.
// Dois jeitos de rodar:
//  - enviarAvisosDeCompromissos: a cada 5 minutos ("1 hora antes" e véspera das 20h);
//  - montarExtrasDoResumo: 1x por dia, às 8h, junto com o aviso de contas (services/push.ts junta os dois num aviso só).

export type Envio = { userId: string; chave: string }

// Tudo pelo cliente de SERVIÇO (cron). Nada daqui vai para o navegador.
export interface AvisosCompromissosRepo {
  // Compromissos das casas de família que podem cair entre `de` e `ate` (com convites e membros de cada casa).
  compromissos(de: string, ate: string): Promise<CompromissoParaAvisar[]>
  // Só as pessoas que têm linha guardada; quem não tem usa PREFERENCIAS_PADRAO (tudo ligado).
  preferencias(): Promise<Map<string, PreferenciasDeAviso>>
  // Grava o que vai ser avisado e devolve SÓ o que era novo (o que já estava gravado volta de fora). É isso que impede o aviso repetido,
  // mesmo que duas rodadas do cron se atropelem.
  reservar(envios: Envio[]): Promise<Envio[]>
  apagarEnviosAntes(dia: string): Promise<void>
}

export type RelatorioDeCompromissos = { umaHora: number; vespera: number }

// Quanto tempo as chaves de envio ficam guardadas (a chave só importa até o dia do compromisso).
export const DIAS_DE_GUARDA_DOS_ENVIOS = 7
// Faxina diária, na primeira rodada depois das 3h (idempotente: rodar de novo não faz mal).
const INICIO_DA_FAXINA = '03:00'
const FIM_DA_FAXINA = '03:10'

const preferenciaDe = (mapa: Map<string, PreferenciasDeAviso>, userId: string) => mapa.get(userId) ?? PREFERENCIAS_PADRAO

// Roda a cada 5 minutos. Aviso nunca quebra nada: o `avisar` já engole falha de envio e vira "sem aviso" sem as chaves VAPID.
// Quem desligou "compromissos" não recebe nem o "1 hora antes" nem a véspera. Só conta o que foi avisado de fato (chave nova).
export async function enviarAvisosDeCompromissos(repo: AvisosCompromissosRepo, avisar: Avisar, agora: Agora): Promise<RelatorioDeCompromissos> {
  const relatorio: RelatorioDeCompromissos = { umaHora: 0, vespera: 0 }
  const lista = await repo.compromissos(agora.dia, somarDias(agora.dia, 1))
  const candidatos: AvisoParaPessoa[] = avisosDeUmaHoraAntes(lista, agora)
  if (naJanelaDaVespera(agora)) candidatos.push(...avisosDaVespera(lista, agora.dia))

  if (candidatos.length > 0) {
    const preferencias = await repo.preferencias()
    const querem = candidatos.filter((c) => preferenciaDe(preferencias, c.userId).compromissos)
    const novos = await repo.reservar(querem.map((c) => ({ userId: c.userId, chave: c.chave })))
    const novo = new Set(novos.map((n) => `${n.userId}\u0000${n.chave}`))

    // Quem recebe o mesmo texto vai junto num envio só.
    const grupos = new Map<string, { userIds: string[]; aviso: AvisoParaPessoa['aviso'] }>()
    for (const c of querem) {
      if (!novo.has(`${c.userId}\u0000${c.chave}`)) continue
      if (c.tipo === 'uma_hora') relatorio.umaHora += 1
      else relatorio.vespera += 1
      const k = `${c.chave}\u0000${c.aviso.corpo}`
      const g = grupos.get(k) ?? { userIds: [], aviso: c.aviso }
      g.userIds.push(c.userId)
      grupos.set(k, g)
    }
    for (const g of grupos.values()) await avisar(g.userIds, g.aviso)
  }

  if (agora.hora >= INICIO_DA_FAXINA && agora.hora < FIM_DA_FAXINA) {
    try {
      await repo.apagarEnviosAntes(somarDias(agora.dia, -DIAS_DE_GUARDA_DOS_ENVIOS))
    } catch {
      // A faxina pode falhar sem atrapalhar o aviso; tenta de novo amanhã.
    }
  }
  return relatorio
}

// ---- resumo das 8h ----

// O que entra no aviso das 8h, além das contas: os compromissos do dia de cada pessoa (só de quem não desligou o resumo),
// tarefas e lembretes do dia e atrasados (só de quem mantém ligadas "Casa e família" e o resumo) e quem desligou as contas
// (para o aviso das 8h não levar contas a quem não quer).
export type ExtrasDoResumo = { itens: Map<string, ItemDoAviso[]>; contasDesligadas: Set<string>; valoresDesligados: Set<string>; casa: Map<string, ItensDaCasa>; cartao?: Map<string, string[]>; vencimentos?: Map<string, string[]> }

export async function montarExtrasDoResumo(repo: Pick<AvisosCompromissosRepo, 'compromissos' | 'preferencias'>, hoje: string, repoCasa?: AvisosCasaRepo): Promise<ExtrasDoResumo> {
  const [lista, preferencias] = await Promise.all([repo.compromissos(hoje, hoje), repo.preferencias()])
  const itens = itensDoResumoPorPessoa(lista, hoje)
  for (const userId of [...itens.keys()]) if (!preferenciaDe(preferencias, userId).resumo) itens.delete(userId)
  const contasDesligadas = new Set([...preferencias].filter(([, p]) => !p.contas).map(([userId]) => userId))
  const valoresDesligados = new Set([...preferencias].filter(([, p]) => !p.valores).map(([userId]) => userId))
  // A parte da casa nunca derruba o resto do resumo: se falhar, o aviso sai só com compromissos e contas.
  let casa = new Map<string, ItensDaCasa>()
  if (repoCasa) {
    try {
      casa = await montarItensDaCasa(repoCasa, preferencias, hoje)
    } catch (e) {
      console.error('Falha ao ler tarefas e lembretes do resumo:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  return { itens, contasDesligadas, valoresDesligados, casa }
}
