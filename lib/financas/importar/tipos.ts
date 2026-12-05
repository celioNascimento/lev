// Linha lida de um arquivo do banco, já num formato comum. Sem banco, sem rede.

export type LinhaImportada = {
  // Dia no fuso de São Paulo, como o banco mostra (AAAA-MM-DD).
  data: string
  // Mesma convenção do Pluggy: conta corrente com sinal (negativo = saiu); cartão positivo = compra.
  valor: number
  descricao: string
  // Identificador que o próprio banco deu (quando o arquivo traz um).
  idExterno: string | null
}

export type LeituraArquivo = {
  linhas: LinhaImportada[]
  // Linhas que o Levia não importa de propósito (ex.: "Pagamento recebido" do cartão).
  ignoradas: number
  // Linhas que não deu para entender: o texto original, para a pessoa conferir.
  invalidas: string[]
}
