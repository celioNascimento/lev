import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import {
  avisoDeCnh,
  avisoDeManutencao,
  ehAvisoSeparadoDeCnh,
  ehAvisoSeparadoDeManutencao,
  eventosDeCnh,
  eventosDeManutencao,
  type CnhParaAvisar,
  type VeiculoParaAvisar,
} from '@/lib/veiculos/avisos-manutencao'
import type { AvisoSeparado, CasaParaAvisar } from './avisos-cartao'
import type { Envio } from './avisos-compromissos'

// Avisos de CNH e de manutenção no celular (docs/passagem-avisos-cnh-manutencao.md). Roda com o cliente de SERVIÇO.
// Sem banco e sem rede aqui: tudo entra por interface, para testar.
// Quem recebe: os ADULTOS da casa que mantêm ligada a chave "Contas e agenda" (a CNH mora na casa pessoal: só o dono). Filho e tablet nunca.
// Sem valor no texto.

export interface AvisosManutencaoRepo {
  // Casas em que pelo menos um adulto tem o aviso ligado no celular (as outras nem são lidas).
  casas(): Promise<CasaParaAvisar[]>
  // Veículos de UMA casa com planos, último serviço de cada item e km atual. `veiculoId` restringe a um só.
  veiculos(casaId: string, veiculoId?: string): Promise<VeiculoParaAvisar[]>
  // CNH da casa (só existe na casa pessoal).
  cnhs(casaId: string): Promise<CnhParaAvisar[]>
  preferencias(): Promise<Map<string, PreferenciasDeAviso>>
  // Grava o que vai ser avisado e devolve SÓ o que era novo (é isso que garante "um aviso por marco").
  reservar(envios: Envio[]): Promise<Envio[]>
}

export type ResultadoDeManutencao = {
  separados: AvisoSeparado[]
  // Frases para o resumo das 8h, por pessoa.
  resumo: Map<string, string[]>
}

const querAviso = (prefs: ReadonlyMap<string, PreferenciasDeAviso>, userId: string) => (prefs.get(userId) ?? PREFERENCIAS_PADRAO).contas

function guardar(resumo: Map<string, string[]>, userId: string, linha: string) {
  resumo.set(userId, [...(resumo.get(userId) ?? []), linha])
}

// Rotina das 8h: CNH e manutenção por data; também confere o km como rede de segurança (o que já foi avisado na hora não repete).
export async function montarAvisosDeManutencao(repo: AvisosManutencaoRepo, hoje: string): Promise<ResultadoDeManutencao> {
  const resultado: ResultadoDeManutencao = { separados: [], resumo: new Map() }
  const casas = await repo.casas()
  if (casas.length === 0) return resultado
  const prefs = await repo.preferencias()

  for (const { casaId, adultos } of casas) {
    const quem = adultos.filter((u) => querAviso(prefs, u))
    if (quem.length === 0) continue
    try {
      for (const ev of eventosDeCnh(await repo.cnhs(casaId), hoje)) {
        const novos = await repo.reservar(quem.map((userId) => ({ userId, chave: ev.chave })))
        if (novos.length === 0) continue
        if (ehAvisoSeparadoDeCnh(ev.marco)) resultado.separados.push({ userIds: novos.map((n) => n.userId), aviso: avisoDeCnh(ev) })
        else for (const n of novos) guardar(resultado.resumo, n.userId, ev.texto)
      }
    } catch (e) {
      console.error('Falha nos avisos de CNH de uma casa:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    try {
      for (const veiculo of await repo.veiculos(casaId)) {
        for (const ev of eventosDeManutencao(veiculo, hoje)) {
          const novos = await repo.reservar(quem.map((userId) => ({ userId, chave: ev.chave })))
          if (novos.length === 0 || ev.silencioso) continue
          if (ehAvisoSeparadoDeManutencao(ev.fase)) resultado.separados.push({ userIds: novos.map((n) => n.userId), aviso: avisoDeManutencao(ev) })
          else for (const n of novos) guardar(resultado.resumo, n.userId, ev.texto)
        }
      }
    } catch (e) {
      console.error('Falha nos avisos de manutenção de uma casa:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  return resultado
}

// Na hora: depois de registrar km (leitura, abastecimento ou serviço), confere só aquele veículo e só o que o km mudou.
export async function avisarManutencaoDoVeiculo(repo: AvisosManutencaoRepo, casaId: string, veiculoId: string, hoje: string): Promise<AvisoSeparado[]> {
  const casa = (await repo.casas()).find((c) => c.casaId === casaId)
  if (!casa) return []
  const prefs = await repo.preferencias()
  const quem = casa.adultos.filter((u) => querAviso(prefs, u))
  if (quem.length === 0) return []
  const separados: AvisoSeparado[] = []
  for (const veiculo of await repo.veiculos(casaId, veiculoId)) {
    for (const ev of eventosDeManutencao(veiculo, hoje, { soKm: true })) {
      const novos = await repo.reservar(quem.map((userId) => ({ userId, chave: ev.chave })))
      if (novos.length === 0) continue
      separados.push({ userIds: novos.map((n) => n.userId), aviso: avisoDeManutencao(ev) })
    }
  }
  return separados
}
