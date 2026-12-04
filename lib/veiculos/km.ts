// Km do veículo: leituras digitadas e abastecimentos. Funções puras, sem banco.
// O km atual não é guardado: é o maior entre tudo o que foi registrado.
import { dataBR } from './formatar'

export type Leitura = { id: string; data: string; km: number }
// `gastoId`: a marca em veiculo_gastos (a compra) que pagou o abastecimento; ausente ou nulo = valor não informado.
export type Abastecimento = { id: string; data: string; quantidade: number; km: number; tanqueCheio: boolean; gastoId?: string | null }

// Um ponto da linha do tempo do odômetro (de uma leitura, de um abastecimento ou de um serviço de manutenção).
export type RegistroKm = { id: string; origem: 'leitura' | 'abastecimento' | 'servico'; data: string; km: number }

// Um serviço de manutenção conta uma vez (o id é o do serviço, mesmo com vários itens).
export type KmDeServico = { servicoId: string; data: string; km: number }

export function registrosDeKm(leituras: readonly Leitura[], abastecimentos: readonly Abastecimento[], servicos: readonly KmDeServico[] = []): RegistroKm[] {
  return [
    ...servicos.map((s) => ({ id: s.servicoId, origem: 'servico' as const, data: s.data, km: s.km })),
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

// Km rodados entre duas datas (AAAA-MM-DD, inclusive): o km mais recente dentro do período menos o último km registrado antes dele
// (ou, se não há registro antes, o primeiro de dentro). Assim o trecho entre meses não se perde. Sem registro dentro, ou sem km rodado, null.
export function kmRodadosNoPeriodo(registros: readonly RegistroKm[], de: string, ate: string): number | null {
  const ateAqui = registros.filter((r) => r.data <= ate)
  const dentro = ateAqui.filter((r) => r.data >= de)
  if (dentro.length === 0) return null
  const fim = Math.max(...dentro.map((r) => r.km))
  const antes = ateAqui.filter((r) => r.data < de)
  const base = antes.length > 0 ? Math.max(...antes.map((r) => r.km)) : Math.min(...dentro.map((r) => r.km))
  return fim - base > 0 ? fim - base : null
}

// Custo por km: gasto do período ÷ km rodados. Sem km rodado, null ("sem dados").
export const custoPorKm = (custo: number, km: number | null): number | null => (km !== null && km > 0 ? custo / km : null)
