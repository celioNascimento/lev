// Km do veículo: leituras digitadas e abastecimentos. Funções puras, sem banco.
// O km atual não é guardado: é o maior entre tudo o que foi registrado.
import { dataBR } from './formatar'

export type Leitura = { id: string; data: string; km: number }
export type Abastecimento = { id: string; data: string; quantidade: number; km: number; tanqueCheio: boolean }

// Um ponto da linha do tempo do odômetro (de uma leitura ou de um abastecimento).
export type RegistroKm = { id: string; origem: 'leitura' | 'abastecimento'; data: string; km: number }

export function registrosDeKm(leituras: readonly Leitura[], abastecimentos: readonly Abastecimento[]): RegistroKm[] {
  return [
    ...leituras.map((l) => ({ id: l.id, origem: 'leitura' as const, data: l.data, km: l.km })),
    ...abastecimentos.map((a) => ({ id: a.id, origem: 'abastecimento' as const, data: a.data, km: a.km })),
  ]
}

// O km atual e o dia em que foi registrado. Se o mesmo km aparece em dois dias, vale o dia mais recente. Sem registro, null.
export function kmAtual(registros: readonly RegistroKm[]): { km: number; data: string } | null {
  let melhor: RegistroKm | null = null
  for (const r of registros) {
    if (!melhor || r.km > melhor.km || (r.km === melhor.km && r.data > melhor.data)) melhor = r
  }
  return melhor ? { km: melhor.km, data: melhor.data } : null
}

const milhar = (n: number) => n.toLocaleString('pt-BR')

// O km só cresce com o tempo: não pode ser menor que o de um registro de dia anterior, nem maior que o de um dia posterior.
// Registros do mesmo dia não se comparam (dois abastecimentos no mesmo dia não têm ordem). `ignorarId` é o registro que está sendo editado.
// Devolve a mensagem de erro, ou null se está tudo certo.
export function conferirKm(registros: readonly RegistroKm[], novo: { data: string; km: number; ignorarId?: string }): string | null {
  const outros = registros.filter((r) => r.id !== novo.ignorarId)
  let antes: RegistroKm | null = null
  let depois: RegistroKm | null = null
  for (const r of outros) {
    if (r.data < novo.data && (!antes || r.km > antes.km)) antes = r
    if (r.data > novo.data && (!depois || r.km < depois.km)) depois = r
  }
  if (antes && novo.km < antes.km) {
    return `O km não pode ser menor que ${milhar(antes.km)} (registrado em ${dataBR(antes.data)}). Se aquele valor estiver errado, corrija o registro dele primeiro.`
  }
  if (depois && novo.km > depois.km) {
    return `O km não pode ser maior que ${milhar(depois.km)} (já registrado em ${dataBR(depois.data)}). Se aquele valor estiver errado, corrija o registro dele primeiro.`
  }
  return null
}
