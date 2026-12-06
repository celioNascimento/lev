import { detectarParcela } from './cartao'
import { podeMarcarProjeto, type MarcaProjeto } from '@/lib/projetos/gastos'
import { podeMarcarVeiculo, type MarcaVeiculo } from '@/lib/veiculos/gastos'
import { classificar, diaLocal, horaDoLancamento, mesLocal } from './classificar'
import type { TipoDoLancamento } from './contas-a-pagar-da-saida'
import { podeMoverMes } from './mes-do-gasto'
import { rotuloOriginal } from './moeda'
import { nomeDaPessoa, type Interna } from './interna'
import type { Natureza, ParteDividida, RegraUsuario, TransacaoBruta } from './tipos'

// Extrato de uma conta: tudo o que entrou e saiu, dia a dia. Funções puras.

export type LinhaExtrato = {
  id: string
  descricao: string
  hora?: string | null // HH:MM; vazio em lançamento manual
  estimada?: string // compra em moeda estrangeira com valor em reais estimado: o valor original (ex.: 'US$ 20,00')
  nota: string | null
  grupo: string
  fluxo: number // positivo = entrou, negativo = saiu
  natureza: Natureza
  // Só gasto e estorno têm categoria para corrigir; o resto é classificado pelo tipo de movimento.
  editavel: boolean
  aviso: string | null
  // Dá para marcar como dinheiro da casa (Pix para a casa ou saque) ou desfazer a marca. Só movimentações do banco numa conta corrente.
  marcavel: boolean
  interna: Interna | null
  saida: boolean
  pessoa: string | null
  // Categoria de renda (a da pessoa, a que o Levia traduz do banco ou "Sem categoria"); só em entrada, nas demais é null.
  categoriaRenda: string | null
  // Dá para escolher a categoria de renda: entrada de conta corrente, ou transferência da mesma pessoa (escolher a categoria a marca como renda).
  editavelRenda: boolean
  // Compra (gasto ou estorno) que pode ser ligada a um projeto, e a marca atual, se houver.
  projetavel: boolean
  projeto: MarcaProjeto | null
  // Compra que pode ser ligada a um veículo (mesma regra do projeto), e a marca atual. Uma compra é de projeto OU de veículo.
  veiculavel: boolean
  veiculo: MarcaVeiculo | null
  parcelada: boolean
  // Subcategoria do lançamento (já com as regras da pessoa), se houver.
  sub: string | null
  // Gasto que pode virar uma conta a pagar ("É uma conta a pagar?") e de que tipo; null quando não dá (entrada, interna, escondida, oculta ou dividida).
  contavel: TipoDoLancamento | null
  // As partes da divisão em categorias (lançamento dividido), ou null. O valor de cada parte já é o desta movimentação.
  divisao: ParteDividida[] | null
  // Dá para dividir em categorias: gasto, ou entrada em conta corrente (não interna). O que já está dividido também pode ser refeito.
  dividivel: boolean
  // Lançamento que outra pessoa escondeu de quem lê: só valor, hora e texto neutro; sem categoria e sem clique.
  reservada: boolean
  // Dia em que reaparece, se foi a própria pessoa que escondeu (selo "Oculta até dd/mm").
  ocultaAte: string | null
  // Dá para dizer que este gasto é de outro mês (ou voltar ao mês real): saída da conta corrente que veio do banco.
  moverMes: boolean
  // Mês (AAAA-MM) escolhido pela pessoa, se movida; o dia continua o real.
  mesGasto: string | null
}

export type DiaExtrato = {
  dia: string // AAAA-MM-DD
  total: number // soma do dia
  saldoFinal: number | null // saldo no fim do dia, calculado a partir do saldo de hoje
  linhas: LinhaExtrato[]
}

export type Extrato = { mes: string; entrou: number; saiu: number; dias: DiaExtrato[] }

const centavos = (n: number) => Math.round(n * 100) / 100

const AVISOS: Partial<Record<Natureza, string>> = {
  pagamento_fatura: 'Pagamento de fatura: não conta como gasto',
  transferencia_propria: 'Entre contas suas: não conta como gasto',
  investimento: 'Investimento: não conta como gasto',
  entrada: 'Entrada',
}

const AVISOS_INTERNA: Record<Interna, string> = {
  marca: 'Dinheiro da casa: não conta como gasto',
  pessoa: 'Pix para a casa: não conta como gasto',
}

// `transacoes`: todas as movimentações da conta desde o início do mês até hoje.
// O saldo do fim de cada dia é o saldo atual menos o que se movimentou depois daquele dia.
export function montarExtrato(transacoes: TransacaoBruta[], mes: string, saldoAtual: number | null, regras: RegraUsuario[] = []): Extrato {
  const itens = transacoes.map((t) => {
    const c = classificar(t, regras)
    return { t, c, dia: diaLocal(t.data) }
  })

  // Extrato e saldo seguem a data real; o mês escolhido em "Esse gasto é de outro mês" só vale para gráficos, categorias e orçamentos.
  const doMes = itens.filter((i) => mesLocal(i.t.data) === mes)
  const porDia = new Map<string, typeof doMes>()
  for (const i of doMes) porDia.set(i.dia, [...(porDia.get(i.dia) ?? []), i])

  let entrou = 0
  let saiu = 0
  const dias: DiaExtrato[] = [...porDia]
    .map(([dia, lista]) => {
      const depois = itens.filter((i) => i.dia > dia).reduce((s, i) => s + i.c.fluxo, 0)
      const linhas = lista
        .map(({ t, c }): LinhaExtrato => ({
          id: t.id,
          descricao: t.descricao,
          hora: horaDoLancamento(t),
          estimada: t.estimativa ? rotuloOriginal(t.estimativa) : undefined,
          nota: t.nota ?? null,
          grupo: c.grupo,
          fluxo: centavos(c.fluxo),
          natureza: c.natureza,
          editavel: !t.reservada && (c.natureza === 'gasto' || c.natureza === 'estorno'),
          aviso: t.reservada ? null : t.interna ? AVISOS_INTERNA[t.interna] : t.renda ? 'Renda' : (AVISOS[c.natureza] ?? null),
          marcavel: !t.reservada && t.contaTipo === 'BANK' && !t.manual && (Boolean(t.interna) || c.natureza === 'gasto'),
          interna: t.interna ?? null,
          saida: c.fluxo < 0,
          pessoa: nomeDaPessoa(t.descricao),
          categoriaRenda: c.categoriaRenda,
          editavelRenda: !t.reservada && t.contaTipo === 'BANK' && !t.interna && c.fluxo > 0 && (c.natureza === 'entrada' || c.natureza === 'transferencia_propria'),
          projetavel: !t.reservada && podeMarcarProjeto(c.natureza),
          projeto: t.projeto ?? null,
          veiculavel: !t.reservada && podeMarcarVeiculo(c.natureza),
          veiculo: t.veiculo ?? null,
          parcelada: Boolean(t.parcela ?? detectarParcela(t.descricao)),
          sub: c.sub ?? null,
          contavel: !t.reservada && !t.ocultaAte && !t.interna && !(t.divisao && t.divisao.length > 1) && c.natureza === 'gasto' && c.fluxo < 0 ? (t.contaTipo === 'CREDIT' ? 'cartao' : t.manual ? 'manual' : 'corrente') : null,
          divisao: t.divisao && t.divisao.length > 1 ? t.divisao : null,
          dividivel: !t.reservada && !t.interna && !t.estimativa && (c.natureza === 'gasto' || (t.contaTipo === 'BANK' && c.fluxo > 0 && (c.natureza === 'entrada' || c.natureza === 'transferencia_propria'))),
          reservada: Boolean(t.reservada),
          ocultaAte: t.ocultaAte ?? null,
          moverMes: podeMoverMes(t, c),
          mesGasto: t.mesCompetencia ?? null,
        }))
        .sort((a, b) => Math.abs(b.fluxo) - Math.abs(a.fluxo))
      for (const l of linhas) {
        if (l.fluxo > 0) entrou += l.fluxo
        else saiu -= l.fluxo
      }
      return { dia, total: centavos(linhas.reduce((s, l) => s + l.fluxo, 0)), saldoFinal: saldoAtual === null ? null : centavos(saldoAtual - depois), linhas }
    })
    .sort((a, b) => (a.dia < b.dia ? 1 : -1))

  return { mes, entrou: centavos(entrou), saiu: centavos(saiu), dias }
}
