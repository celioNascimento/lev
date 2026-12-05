// As abas da tela de um veículo (barra de baixo) e como cada atalho (⋮, +, endereço) escolhe a aba.
export const ABAS_VEICULO = ['resumo', 'manutencao', 'custos', 'uso'] as const
export type AbaVeiculo = (typeof ABAS_VEICULO)[number]

export const ROTULO_ABA: Record<AbaVeiculo, string> = { resumo: 'Resumo', manutencao: 'Manutenção', custos: 'Custos', uso: 'Uso' }

// Formulário que já nasce aberto (vem do ⋮ ou do +).
export type Abrir = 'abastecer' | 'km' | 'gasto' | 'servico'

// Aba em que mora cada formulário.
export const ABA_DO_FORMULARIO: Record<Abrir, AbaVeiculo> = { abastecer: 'uso', km: 'uso', gasto: 'custos', servico: 'manutencao' }

export const ehAba = (v: unknown): v is AbaVeiculo => typeof v === 'string' && (ABAS_VEICULO as readonly string[]).includes(v)

// Quem abre um formulário cai na aba dele; senão vale `?aba=`; sem nada (ou valor inválido), Resumo.
export function abaInicial(aba: unknown, abrir?: Abrir): AbaVeiculo {
  if (abrir) return ABA_DO_FORMULARIO[abrir]
  return ehAba(aba) ? aba : 'resumo'
}

export type AcaoDaAba = { rotulo: string; href: string }

// O que o botão + faz em cada aba. Resumo não tem +.
export function acoesDaAba(aba: AbaVeiculo, id: string, eletrico: boolean): AcaoDaAba[] {
  const base = `/veiculos/${id}`
  if (aba === 'custos') return [{ rotulo: 'Lançar gasto', href: `${base}?gasto=1` }]
  if (aba === 'manutencao') return [{ rotulo: 'Registrar serviço', href: `${base}?servico=1` }]
  if (aba === 'uso') return [{ rotulo: eletrico ? 'Registrar carga' : 'Registrar abastecimento', href: `${base}?abastecer=1` }, { rotulo: 'Atualizar km', href: `${base}?km=1` }]
  return []
}
