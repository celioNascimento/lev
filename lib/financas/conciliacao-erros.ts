// Códigos que a função `consolidar_lancamento_manual` devolve no erro, traduzidos para a pessoa. Função pura.
// `conflito:*` = há o que resolver à mão antes (nada foi gravado). `invalido:*` = os dois lançamentos não combinam. `nao_encontrado:*` = sumiu.

export const MENSAGENS_CONCILIACAO: Record<string, string> = {
  'conflito:espacos_diferentes': 'Um lançamento é do seu espaço Meu e o outro é da Família. Só dá para juntar dentro do mesmo espaço.',
  'conflito:divisao': 'Um dos dois está dividido em categorias. Desfaça a divisão e tente de novo.',
  'conflito:oculta': 'Um dos dois está escondido por um tempo (presente oculto). Mostre de novo e tente de novo.',
  'conflito:transferencia': 'Um dos dois está marcado como dinheiro entre contas suas. Tire essa marca e tente de novo.',
  'conflito:conta_a_pagar': 'O lançamento à mão está ligado a uma conta a pagar. Resolva pela conta, na aba Pagar.',
  'conflito:ja_consolidado': 'Este lançamento do banco já foi juntado com outro lançamento seu.',
  'conflito:projeto_e_veiculo': 'Um está num projeto e o outro num veículo. Deixe só um dos dois e tente de novo.',
  'conflito:veiculo_nos_dois': 'Os dois estão marcados como gasto de veículo. Tire a marca de um deles e tente de novo.',
  'conflito:projeto_diferente': 'Os dois estão em projetos (ou itens) diferentes. Deixe no mesmo projeto e tente de novo.',
  'conflito:fatura_diferente': 'Os dois estão em faturas diferentes. Deixe na mesma fatura e tente de novo.',
  'invalido:valores_diferentes': 'Os valores não são iguais, então não parecem o mesmo gasto.',
  'invalido:fora_da_janela': 'As datas estão a mais de 5 dias uma da outra, então não parecem o mesmo gasto.',
  'invalido:origem_nao_e_manual': 'Só um lançamento feito à mão pode ser juntado.',
  'invalido:destino_e_manual': 'O outro lançamento precisa ser o que veio do banco.',
  'invalido:outra_casa': 'Esses lançamentos não são deste espaço.',
  'invalido:lancamentos': 'Escolha dois lançamentos diferentes.',
  'nao_encontrado:manual': 'O lançamento feito à mão não existe mais. Recarregue a tela.',
  'nao_encontrado:banco': 'O lançamento do banco não existe mais. Recarregue a tela.',
}

export const MENSAGEM_CONCILIACAO_GENERICA = 'Não foi possível juntar agora. Tente de novo em instantes.'

const CODIGO = /\b(?:conflito|invalido|nao_encontrado):[a-z_]+/

// Tira o código do texto do erro do banco (que pode vir com prefixo); undefined se não for um dos nossos.
export function codigoDaConciliacao(mensagemDoBanco: unknown): string | undefined {
  if (typeof mensagemDoBanco !== 'string') return undefined
  const achado = CODIGO.exec(mensagemDoBanco)?.[0]
  return achado && achado in MENSAGENS_CONCILIACAO ? achado : undefined
}

export function mensagemDaConciliacao(codigo: string | undefined): string {
  return (codigo && MENSAGENS_CONCILIACAO[codigo]) || MENSAGEM_CONCILIACAO_GENERICA
}

// O que o lançamento do banco herda do manual (devolvido pela prévia). Texto curto para a confirmação.
export type Herda = { categoria: number; observacao: number; tags: number; ajustes: number; fatura: number; projeto: number; veiculo: number }

export function resumoDoQueHerda(h: Herda): string {
  const itens: string[] = []
  if (h.categoria > 0) itens.push('a categoria')
  if (h.observacao > 0) itens.push('a observação')
  if (h.tags > 0) itens.push(h.tags === 1 ? 'a tag' : 'as tags')
  if (h.projeto > 0) itens.push('o projeto')
  if (h.veiculo > 0) itens.push('o veículo')
  if (h.fatura > 0) itens.push('a fatura escolhida')
  if (h.ajustes > 0) itens.push('as marcas de caixa')
  if (itens.length === 0) return 'O lançamento feito à mão será apagado. Não há nada para passar para o do banco.'
  const lista = itens.length === 1 ? itens[0] : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`
  return `O lançamento do banco fica com ${lista} que você escolheu. O lançamento feito à mão será apagado.`
}
