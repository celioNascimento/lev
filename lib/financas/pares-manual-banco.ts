import { classificar, diaLocal } from './classificar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Lançamento feito à mão × lançamento que veio do banco (Pluggy ou extrato importado): procura os que parecem
// ser o MESMO gasto contado duas vezes. Funções puras: só sugerem; quem decide é a pessoa (nada se junta sozinho).
//
// O par vale quando:
//  - o valor é igual, em centavos, e o dinheiro andou para o mesmo lado (saída com saída, entrada com entrada);
//  - o dia (fuso de São Paulo) difere em até JANELA_DIAS_PAREAMENTO dias;
//  - a conta NÃO precisa ser a mesma (o gasto à mão costuma ficar numa conta manual, tipo "Dinheiro"). Quando há mais de
//    um candidato, a mesma conta vem primeiro, depois a data mais próxima.
// Ficam de fora: pagamento de fatura, dinheiro entre contas suas e investimento; lançamento escondido de quem lê
// (presente oculto) ou parte de lançamento dividido; valor ainda estimado (moeda estrangeira); pares já recusados
// ("São dois"); manual já ligado a uma conta a pagar; banco já ligado a outro manual.

export const JANELA_DIAS_PAREAMENTO = 5

// O que impede juntar os dois sem antes resolver à mão (como já se faz no presente oculto).
export type ConflitoConsolidacao = 'divisao' | 'oculta' | 'projeto_diferente' | 'veiculo_diferente' | 'projeto_e_veiculo' | 'fatura_diferente'

export type ParRecusado = { manualId: string; bancoId: string }

export type OpcoesPareamento = {
  regras?: RegraUsuario[]
  recusados?: readonly ParRecusado[]
  // Lançamentos manuais que a conta a pagar já cuida (a duplicidade dela tem aviso próprio).
  manuaisLigados?: ReadonlySet<string>
  // Lançamentos do banco que já absorveram um manual.
  bancoLigados?: ReadonlySet<string>
}

export type CandidatoBanco = {
  id: string
  descricao: string
  dia: string // AAAA-MM-DD
  valor: number // sempre positivo, em reais
  contaId: string | null
  mesmaConta: boolean
  dias: number // diferença de dias para o manual
  // Outro lançamento manual também quer este do banco.
  compartilhado: boolean
  conflitos: ConflitoConsolidacao[]
}

export type ParSuspeito = {
  chave: string
  manual: { id: string; descricao: string; dia: string; valor: number; contaId: string | null; direcao: Direcao }
  candidatos: CandidatoBanco[]
  // Mais de um candidato: a pessoa escolhe qual é o mesmo.
  ambiguo: boolean
}

export type Direcao = 'saida' | 'entrada'

type Base = { t: TransacaoBruta; dia: string; centavos: number; direcao: Direcao }

const centavosDe = (n: number) => Math.round(Math.abs(n) * 100)
const diasEntre = (a: string, b: string) => Math.abs(Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000))

// Só gasto e entrada de verdade entram. Valor zerado, escondido, parte de divisão ou estimado (moeda estrangeira) ficam de fora.
function paraBase(t: TransacaoBruta, regras: RegraUsuario[]): Base | null {
  if (t.reservada || t.parte || t.estimativa) return null
  const c = classificar(t, regras)
  if ((c.natureza !== 'gasto' && c.natureza !== 'entrada') || c.fluxo === 0) return null
  return { t, dia: diaLocal(t.data), centavos: centavosDe(c.fluxo), direcao: c.fluxo < 0 ? 'saida' : 'entrada' }
}

const mesmaMarcaVeiculo = (a: NonNullable<TransacaoBruta['veiculo']>, b: NonNullable<TransacaoBruta['veiculo']>) => a.veiculoId === b.veiculoId && a.tipo === b.tipo

// O que, nos dois lançamentos, não dá para juntar sem a pessoa resolver antes. Lista vazia = pode juntar.
export function conflitosDeConsolidacao(manual: TransacaoBruta, banco: TransacaoBruta): ConflitoConsolidacao[] {
  const c: ConflitoConsolidacao[] = []
  if (manual.divisao?.length || banco.divisao?.length) c.push('divisao')
  if (manual.ocultaAte || banco.ocultaAte) c.push('oculta')
  if (manual.projeto && banco.projeto && (manual.projeto.projetoId !== banco.projeto.projetoId || manual.projeto.itemId !== banco.projeto.itemId)) c.push('projeto_diferente')
  if (manual.veiculo && banco.veiculo && !mesmaMarcaVeiculo(manual.veiculo, banco.veiculo)) c.push('veiculo_diferente')
  if ((manual.projeto && banco.veiculo) || (manual.veiculo && banco.projeto)) c.push('projeto_e_veiculo')
  if (manual.faturaAjustada && banco.faturaAjustada && manual.faturaMes !== banco.faturaMes) c.push('fatura_diferente')
  return c
}

type Alvo = { direcao: Direcao; centavos: number; dia: string; contaId: string | null }

function candidatosDe(alvo: Alvo, bancos: Base[], recusadoPara: (bancoId: string) => boolean): { b: Base; dias: number; mesmaConta: boolean }[] {
  return bancos
    .filter((b) => b.direcao === alvo.direcao && b.centavos === alvo.centavos && !recusadoPara(b.t.id))
    .map((b) => ({ b, dias: diasEntre(alvo.dia, b.dia), mesmaConta: alvo.contaId !== null && b.t.contaId === alvo.contaId }))
    .filter((c) => c.dias <= JANELA_DIAS_PAREAMENTO)
    .sort((x, y) => Number(y.mesmaConta) - Number(x.mesmaConta) || x.dias - y.dias || x.b.dia.localeCompare(y.b.dia) || x.b.t.id.localeCompare(y.b.t.id))
}

function separar(transacoes: TransacaoBruta[], o: OpcoesPareamento): { manuais: Base[]; bancos: Base[] } {
  const regras = o.regras ?? []
  const manuais: Base[] = []
  const bancos: Base[] = []
  for (const t of transacoes) {
    if (t.manual) {
      if (o.manuaisLigados?.has(t.id)) continue
      const b = paraBase(t, regras)
      if (b) manuais.push(b)
    } else {
      if (o.bancoLigados?.has(t.id)) continue
      const b = paraBase(t, regras)
      if (b) bancos.push(b)
    }
  }
  return { manuais, bancos }
}

// Os lançamentos manuais que têm ao menos um do banco parecido, do mais recente ao mais antigo.
// Passe os lançamentos INTEIROS (antes de `expandirPartes`).
export function parearManualBanco(transacoes: TransacaoBruta[], opcoes: OpcoesPareamento = {}): ParSuspeito[] {
  const { manuais, bancos } = separar(transacoes, opcoes)
  const recusados = new Set((opcoes.recusados ?? []).map((r) => `${r.manualId}|${r.bancoId}`))

  const listas = manuais.map((m) => ({
    m,
    achados: candidatosDe({ direcao: m.direcao, centavos: m.centavos, dia: m.dia, contaId: m.t.contaId ?? null }, bancos, (bancoId) => recusados.has(`${m.t.id}|${bancoId}`)),
  }))

  const querem = new Map<string, number>()
  for (const { achados } of listas) for (const a of achados) querem.set(a.b.t.id, (querem.get(a.b.t.id) ?? 0) + 1)

  return listas
    .filter(({ achados }) => achados.length > 0)
    .map(({ m, achados }) => ({
      chave: `par:${m.t.id}`,
      manual: { id: m.t.id, descricao: m.t.descricao, dia: m.dia, valor: m.centavos / 100, contaId: m.t.contaId ?? null, direcao: m.direcao },
      candidatos: achados.map((a) => ({
        id: a.b.t.id,
        descricao: a.b.t.descricao,
        dia: a.b.dia,
        valor: a.b.centavos / 100,
        contaId: a.b.t.contaId ?? null,
        mesmaConta: a.mesmaConta,
        dias: a.dias,
        compartilhado: (querem.get(a.b.t.id) ?? 0) > 1,
        conflitos: conflitosDeConsolidacao(m.t, a.b.t),
      })),
      ambiguo: achados.length > 1,
    }))
    .sort((a, b) => b.manual.dia.localeCompare(a.manual.dia) || a.manual.id.localeCompare(b.manual.id))
}

export type NovoLancamento = { tipo: 'gasto' | 'entrada'; valor: number; dia: string; contaId?: string | null }

// Para o formulário de lançar à mão: antes de salvar, o banco já trouxe algo parecido?
// Quase igual ao par, mas ainda não existe o lançamento manual (só o que a pessoa digitou).
export function candidatosParaNovo(novo: NovoLancamento, transacoes: TransacaoBruta[], opcoes: OpcoesPareamento = {}): CandidatoBanco[] {
  if (!(novo.valor > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(novo.dia)) return []
  const { bancos } = separar(transacoes, opcoes)
  const alvo: Alvo = { direcao: novo.tipo === 'gasto' ? 'saida' : 'entrada', centavos: centavosDe(novo.valor), dia: novo.dia, contaId: novo.contaId ?? null }
  return candidatosDe(alvo, bancos, () => false).map((a) => ({
    id: a.b.t.id,
    descricao: a.b.t.descricao,
    dia: a.b.dia,
    valor: a.b.centavos / 100,
    contaId: a.b.t.contaId ?? null,
    mesmaConta: a.mesmaConta,
    dias: a.dias,
    compartilhado: false,
    conflitos: [],
  }))
}
