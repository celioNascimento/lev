// Tipos da camada de análise financeira. Funções puras, sem banco nem rede.

export type TipoConta = 'BANK' | 'CREDIT'

import type { Interna } from './interna'

export type TransacaoBruta = {
  id: string
  descricao: string
  // Valor exatamente como veio do Pluggy: o sinal depende do tipo da conta.
  valor: number
  tipo: 'DEBIT' | 'CREDIT'
  data: string // ISO com fuso
  categoria: string | null // categoria original do Pluggy (inglês)
  contaTipo: TipoConta
  // Parcelamento informado pelo banco (via Pluggy). Quando falta, tentamos ler "2/5" da descrição.
  parcela?: { atual: number; total: number } | null
  // Mês (AAAA-MM) da fatura prevista pelo Pluggy, quando informa. Só compras no cartão.
  faturaMes?: string | null
  // Observação que a pessoa escreveu (ex.: "celular da Giselle").
  nota?: string | null
  // Lançada à mão (ex.: dinheiro), não veio do banco.
  manual?: boolean
  // Marcada como dinheiro que não saiu da casa (Pix para a casa ou saque). Já vem refletida na categoria.
  interna?: Interna | null
  // A pessoa marcou esta entrada como renda (ex.: salário que chega como "transferência da mesma pessoa").
  renda?: boolean
  // Entrada que é só o salário já contado em outro banco (transferência da mesma pessoa de mesmo valor). Nunca é renda: vence a marca "É renda", a divisão e as regras de renda.
  espelhoSalario?: boolean
  // Só em pagamento de fatura: mês (AAAA-MM) da fatura que a pessoa escolheu para este pagamento.
  mesFatura?: string | null
  // Mês (AAAA-MM) a que a pessoa disse que esta saída da conta corrente pertence ("Esse gasto é de outro mês"). Gráficos, categorias,
  // orçamentos e previsão usam este mês; saldo, extrato e Caixa seguem a data real. Ausente = vale o mês da data.
  mesCompetencia?: string | null
  // Compra do cartão que a pessoa colocou à mão em outra fatura (faturaMes já traz o mês escolhido).
  faturaAjustada?: boolean
  // Moeda do valor quando não é reais (ex.: 'USD'); ausente = reais. Compra internacional pendente chega no valor original.
  moeda?: string
  // Preenchido quando `moeda` é estrangeira e o banco ainda não informou o valor em reais: `valor` passa a ser a
  // estimativa (original x cotação do dia) ou 0 se não houve cotação. Nunca é gravado.
  estimativa?: { moeda: string; original: number; cotacao: number | null } | null
  // Tags que a pessoa colocou (ids) e se alguma delas é "fora da média": o gasto vale no mês, mas não entra nas médias.
  tags?: string[]
  foraDaMedia?: boolean
  // Compra que a pessoa marcou como de um projeto (e, se quis, de um item do orçamento). Vale da própria compra ou de toda a compra parcelada.
  projeto?: { projetoId: string; itemId: string | null }
  // Compra que a pessoa marcou como de um veículo (e que tipo de gasto é). Vale da própria compra ou de toda a compra parcelada. Não vale junto com `projeto`.
  veiculo?: import('@/lib/veiculos/gastos').MarcaVeiculo
  // Conta (ou cartão) de onde veio a movimentação.
  contaId?: string
  // Só em pagamento de fatura: cartão que a pessoa disse que foi pago (vazio = não informado).
  cartaoPago?: string | null
  // A pessoa dividiu este lançamento em várias categorias. Valores em reais (positivos) já ajustados a este lançamento;
  // a soma é exatamente o total dele. Só existe no lançamento inteiro (antes de `expandirPartes`).
  divisao?: ParteDividida[]
  // Só nas partes geradas por `expandirPartes`: de qual lançamento vieram e a categoria da parte. A parte é uma
  // "mini-movimentação" (id `origem#ordem`, valor = o da parte) e `classificar` usa esta categoria no lugar da regra.
  parte?: { origemId: string; ordem: number; de: number; grupo: string; sub: string | null; natureza: 'gasto' | 'renda' }
  // Lançamento que outra pessoa da casa escondeu de quem está lendo (presente oculto): só valor, data e conta são verdadeiros.
  // A descrição é um texto neutro e a categoria some; não se edita, não entra em tag, projeto nem regra.
  reservada?: boolean
  // Dia (AAAA-MM-DD) em que reaparece um lançamento que ESTA pessoa escondeu de outras (presente oculto). Só quem marcou recebe isto.
  ocultaAte?: string
}

export type ParteDividida = { grupo: string; sub: string | null; natureza: 'gasto' | 'renda'; valor: number }

export type RegraUsuario = {
  grupo: string
  sub?: string // subcategoria dentro do grupo (ex.: Energia); vazia = só o grupo
  contem?: string // trecho da descrição (sem diferenciar maiúsculas/acentos): vale para todas as iguais
  transacaoId?: string // ou uma compra específica; vence a regra por trecho
  // 'gasto' (padrão, quando ausente) classifica gastos e estornos; 'renda' classifica entradas.
  natureza?: 'gasto' | 'renda'
}

// gasto/entrada entram nos totais; os demais ficam de fora para não contar duas vezes.
export type Natureza =
  | 'gasto'
  | 'entrada'
  | 'estorno'
  | 'pagamento_fatura'
  | 'transferencia_propria'
  | 'investimento'

export type Classificada = {
  id: string
  grupo: string
  // Subcategoria dentro do grupo (ex.: Energia): da regra da pessoa ou da categoria que o banco informou.
  sub: string | null
  natureza: Natureza
  // Positivo = dinheiro entrou, negativo = dinheiro saiu (já normalizado por tipo de conta).
  fluxo: number
  mes: string // YYYY-MM no fuso de São Paulo
  porRegra: boolean
  // Só em entrada: a categoria de renda (a da pessoa, a que o Levia traduz do banco ou "Sem categoria"). Nas demais, null.
  categoriaRenda: string | null
  // A categoria de renda veio de uma regra da pessoa (e não da tradução do banco).
  rendaPorRegra: boolean
}

export type LinhaGrupo = { grupo: string; total: number; quantidade: number }

export type ResumoMes = {
  mes: string
  entrou: number // entradas reais (salário, Pix recebido...)
  gastou: number
  // Transferências entre contas suas: quando só um dos lados está conectado, aparecem aqui
  // em vez de sumir. Com os dois bancos conectados tendem a se anular (líquido perto de zero).
  veioDeOutraConta: number
  foiParaOutraConta: number
  transferenciasLiquido: number
  sobrou: number // entrou + transferenciasLiquido - gastou
  sobrouSemTransferencias: number // entrou - gastou
  porGrupo: LinhaGrupo[]
  paraRevisar: string[]
  ignoradas: number
}
