import type {
  ContaPluggy,
  FaturaPluggy,
  InvestimentoPluggy,
  TransacaoPluggy,
} from './tipos'

// Converte o formato do Pluggy para as colunas das tabelas do Levia. Funções puras, sem rede.

const soData = (v?: string | null) => (v ? v.slice(0, 10) : null)

// "2026-10" ou "2026-10-05" -> "2026-10". Valor fora desse formato vira nulo (o banco recusaria).
const mesDaFatura = (v?: string | null) => (v && /^\d{4}-(0[1-9]|1[0-2])/.test(v) ? v.slice(0, 7) : null)

export function mapearConta(c: ContaPluggy, casaId: string, conexaoId: string, agora: string) {
  const digitos = (c.number ?? '').replace(/\D/g, '')
  return {
    casa_id: casaId,
    conexao_id: conexaoId,
    pluggy_id: c.id,
    tipo: c.type,
    subtipo: c.subtype ?? null,
    nome: c.marketingName || c.name,
    final_numero: digitos ? digitos.slice(-4) : null,
    saldo: c.balance ?? 0,
    moeda: c.currencyCode || 'BRL',
    limite_credito: c.creditData?.creditLimit ?? null,
    limite_disponivel: c.creditData?.availableCreditLimit ?? null,
    fechamento_fatura: soData(c.creditData?.balanceCloseDate),
    vencimento_fatura: soData(c.creditData?.balanceDueDate),
    atualizada_em: agora,
  }
}

// Valor em reais. Compra em moeda estrangeira (ex.: US$ 20,00) vem em `amount` na moeda original; quando o Pluggy
// informa o valor convertido, é ele que vale (mantém o sinal de `amount`). Sem o convertido, fica o `amount`.
export function valorEmReais(t: Pick<TransacaoPluggy, 'amount' | 'currencyCode' | 'amountInAccountCurrency'>): number {
  const estrangeira = Boolean(t.currencyCode) && t.currencyCode !== 'BRL'
  const convertido = t.amountInAccountCurrency
  if (!estrangeira || typeof convertido !== 'number' || !Number.isFinite(convertido) || convertido === 0) return t.amount
  return t.amount < 0 ? -Math.abs(convertido) : Math.abs(convertido)
}

// Moeda em que `valor` ficou gravado: a estrangeira (ex.: 'USD') só enquanto o banco não informou o valor em reais;
// com o valor convertido (ou em reais) é 'BRL'. A próxima sincronização corrige sozinha quando o convertido chega.
export function moedaDoValor(t: Pick<TransacaoPluggy, 'amount' | 'currencyCode' | 'amountInAccountCurrency'>): string {
  const estrangeira = Boolean(t.currencyCode) && t.currencyCode !== 'BRL'
  return estrangeira && valorEmReais(t) === t.amount ? (t.currencyCode as string) : 'BRL'
}

export function mapearTransacao(t: TransacaoPluggy, casaId: string, contaId: string, agora: string) {
  return {
    casa_id: casaId,
    conta_id: contaId,
    pluggy_id: t.id,
    descricao: t.description || t.descriptionRaw || '(sem descrição)',
    valor: valorEmReais(t),
    moeda: moedaDoValor(t),
    tipo: t.type,
    data: t.date,
    categoria: t.category ?? null,
    status: t.status ?? null,
    parcela_atual: t.creditCardMetadata?.installmentNumber ?? null,
    parcela_total: t.creditCardMetadata?.totalInstallments ?? null,
    valor_total_compra: t.creditCardMetadata?.totalAmount ?? null,
    fatura_pluggy_id: t.creditCardMetadata?.billId ?? null,
    fatura_mes_previsto: mesDaFatura(t.creditCardMetadata?.billForecastDate),
    fatura_fechamento: soData(t.creditCardMetadata?.billClosingDate ?? t.billClosingDate),
    atualizada_em: agora,
  }
}

export function mapearFatura(f: FaturaPluggy, casaId: string, contaId: string, agora: string) {
  return {
    casa_id: casaId,
    conta_id: contaId,
    pluggy_id: f.id,
    vencimento: f.dueDate.slice(0, 10),
    fechamento: soData(f.billClosingDate),
    valor_total: f.totalAmount,
    pagamento_minimo: f.minimumPaymentAmount ?? null,
    moeda: f.totalAmountCurrencyCode || 'BRL',
    atualizada_em: agora,
  }
}

export function mapearInvestimento(
  i: InvestimentoPluggy,
  casaId: string,
  conexaoId: string,
  agora: string,
) {
  return {
    casa_id: casaId,
    conexao_id: conexaoId,
    pluggy_id: i.id,
    nome: i.name,
    tipo: i.type,
    subtipo: i.subtype ?? null,
    saldo: i.balance ?? 0,
    valor_aplicado: i.amountOriginal ?? null,
    lucro: i.amountProfit ?? null,
    emissor: i.issuer ?? null,
    data_referencia: i.date ?? null,
    moeda: i.currencyCode || 'BRL',
    atualizado_em: agora,
  }
}
