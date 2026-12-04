// Gastos do veículo: compras do banco/cartão (ou lançamentos manuais) que a pessoa marcou como "do veículo". Funções puras.
// A compra continua sendo uma compra normal (categoria, mês, totais); a marca só diz de que veículo ela é e que tipo de gasto é.
import { detectarParcela } from '@/lib/financas/cartao'
import { classificar, normalizarTexto } from '@/lib/financas/classificar'
import type { Natureza, RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { podeMarcarProjeto } from '@/lib/projetos/gastos'

export const TIPOS_GASTO = ['combustivel', 'manutencao', 'ipva', 'seguro', 'licenciamento', 'lavagem', 'outros'] as const
export type TipoGasto = (typeof TIPOS_GASTO)[number]

export const ROTULO_TIPO_GASTO: Record<TipoGasto, string> = {
  combustivel: 'Combustível',
  manutencao: 'Manutenção',
  ipva: 'IPVA',
  seguro: 'Seguro',
  licenciamento: 'Licenciamento',
  lavagem: 'Lavagem',
  outros: 'Outros',
}

export const ehTipoGasto = (v: unknown): v is TipoGasto => typeof v === 'string' && (TIPOS_GASTO as readonly string[]).includes(v)

// A que veículo uma compra pertence, que tipo de gasto é e se está fora da média. `gastoId` é a marca em veiculo_gastos (liga o gasto ao abastecimento).
export type MarcaVeiculo = { veiculoId: string; tipo: TipoGasto; foraDaMedia: boolean; gastoId: string }

// Mesma regra de Projetos: só compra de verdade (gasto ou estorno) pode ser marcada.
export const podeMarcarVeiculo = (natureza: Natureza) => podeMarcarProjeto(natureza)

const PALAVRAS: [RegExp, TipoGasto][] = [
  [/\bipva\b/, 'ipva'],
  [/\blicenciamento\b|\bcrlv\b/, 'licenciamento'],
  [/\bseguro\b|\bporto seguro\b/, 'seguro'],
  [/\blava[\s-]?(jato|rapido)\b|\blavagem\b|\bcar wash\b/, 'lavagem'],
  [/\bposto\b|\bcombustivel\b|\bgasolina\b|\betanol\b|\bshell\b|\bipiranga\b|\bpetrobras\b/, 'combustivel'],
  [/\boficina\b|\bmecanic\w*\b|\bpneu\w*\b|\bauto ?pecas?\b|\bborracharia\b|\brevisao\b/, 'manutencao'],
]

// Sugere o tipo do gasto pela subcategoria da compra (Combustível, Manutenção) e, se não houver, por palavras da descrição.
// É só sugestão: quem marca confirma ou troca.
export function tipoSugerido(t: { sub: string | null; descricao: string }): TipoGasto {
  const sub = t.sub ? normalizarTexto(t.sub) : ''
  if (sub === 'combustivel') return 'combustivel'
  if (sub === 'manutencao') return 'manutencao'
  const texto = normalizarTexto(t.descricao)
  for (const [re, tipo] of PALAVRAS) if (re.test(texto)) return tipo
  return 'outros'
}

// Descrição do lançamento manual criado ao lançar à mão: "Combustível · Argo".
export const descricaoDoLancamento = (tipo: TipoGasto, apelido: string): string => `${ROTULO_TIPO_GASTO[tipo]} · ${apelido}`.slice(0, 80)

// Subcategoria do lançamento manual (a categoria é sempre Carro e transporte).
export const subDoLancamento = (tipo: TipoGasto): string | null => (tipo === 'combustivel' ? 'Combustível' : tipo === 'manutencao' ? 'Manutenção' : null)
export const GRUPO_VEICULO = 'Carro e transporte'


export type CompraLivre = { id: string; descricao: string; data: string; valor: number; parcelada: boolean }

// Compras recentes que ainda não são de projeto nem de veículo: a lista "Já está no banco ou cartão" ao registrar um abastecimento.
// Só gasto de verdade, da mais nova para a mais antiga.
export function comprasLivres(transacoes: readonly TransacaoBruta[], regras: RegraUsuario[] = [], limite = 30): CompraLivre[] {
  const lista: CompraLivre[] = []
  for (const t of transacoes) {
    if (t.projeto || t.veiculo || t.reservada) continue
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto') continue
    lista.push({ id: t.id, descricao: t.descricao, data: t.data, valor: Math.round(-c.fluxo * 100) / 100, parcelada: Boolean(t.parcela ?? detectarParcela(t.descricao)) })
  }
  return lista.sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, limite)
}
