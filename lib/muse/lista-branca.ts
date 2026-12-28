// Lista branca de campos: o que o Muse pode receber em cada rota. Campo que não está aqui não sai, e é descartado
// mesmo que o servidor monte o objeto com ele por engano. O teste trava a lista: mudar um campo exige mudar o teste.

export const ROTAS_DO_MUSE = ['atencao', 'mes', 'contas-a-pagar', 'agenda', 'pedido', 'criados-pelo-muse', 'orcamentos', 'gastos-por-categoria', 'previsao', 'impacto', 'analise', 'analise-atencao', 'analise-comparativo', 'analise-proximos', 'analise-frases', 'datas', 'saude', 'saude-orcamentos', 'veiculos', 'veiculos-vencimentos', 'veiculos-manutencao', 'avisos'] as const
export type RotaDoMuse = (typeof ROTAS_DO_MUSE)[number]

// Campos de cada item, por rota. Sem ids de pessoa, sem caminhos internos (href), sem e-mail, sem nome de convidado.
export const CAMPOS_DO_MUSE = {
  atencao: ['id', 'fonte', 'titulo', 'detalhe', 'dia', 'hora', 'urgente'],
  mes: ['mes', 'entrou', 'gastou', 'faturaDoMes', 'faturaPaga', 'sobrou', 'faturaEmAberto'],
  'contas-a-pagar': ['id', 'nome', 'valor', 'valorDaConta', 'vencimento', 'situacao'],
  agenda: ['id', 'tipo', 'titulo', 'dia', 'hora', 'detalhe'],
  // Pedido do Muse para criar ou excluir compromisso (docs/passagem-muse-agenda.md) ou criar conta a pagar (docs/passagem-muse-orcamento.md) ou lançar gasto (docs/passagem-muse-gasto.md) ou registrar km, abastecimento, serviço e vencimento de veículo (docs/passagem-muse-veiculos-escrita.md; o veículo sai só pelo apelido). Só o que o próprio Muse mandou e a situação.
  pedido: ['id', 'acao', 'situacao', 'expiraEm', 'titulo', 'dia', 'horaInicio', 'horaFim', 'local', 'compromissoId', 'valor', 'grupo', 'sub', 'nota', 'apelido', 'km', 'quantidade', 'tanqueCheio', 'itens', 'tipoVencimento', 'contaId', 'competencia', 'alcance', 'valorAnterior'],
  'criados-pelo-muse': ['id', 'titulo', 'dia', 'horaInicio'],
  // Orçamento e previsão (docs/passagem-muse-orcamento.md): só valores agregados por categoria e por mês. Nunca lançamento individual, descrição, nota, tag nem nome de quem recebeu.
  orcamentos: ['grupo', 'sub', 'teto', 'gasto', 'percentualUsado', 'restante'],
  'gastos-por-categoria': ['grupo', 'sub', 'total'],
  previsao: ['mes', 'entra', 'sai', 'sobra'],
  impacto: ['categoria', 'mes', 'valor', 'teto', 'gasto', 'restante', 'restanteAposValor', 'cabe', 'sobraDoMesAposValor'],
  // Análise do Levia (docs/passagem-analises.md): a mesma da tela Análises, calculada por regras. Só agregado por categoria e contas/compromissos que o Muse já lê nas outras rotas.
  analise: ['hoje', 'mes', 'mesAnterior', 'ateODia'],
  'analise-atencao': ['id', 'tipo', 'titulo', 'detalhe', 'urgente'],
  'analise-comparativo': ['grupo', 'atual', 'anterior', 'diferenca', 'variacaoPercentual'],
  'analise-proximos': ['id', 'tipo', 'titulo', 'dia', 'hora', 'detalhe'],
  'analise-frases': ['texto'],
  // Datas dos adultos e do casamento (docs/passagem-datas-da-familia.md): sem o ano, sem a idade, sem filho e sem o aniversário de quem lê.
  datas: ['id', 'tipo', 'titulo', 'dia', 'faltam', 'lembrarPresente'],
  // Saúde financeira (docs/passagem-muse-saude-veiculos.md): a mesma da aba Saúde. Percentuais, faixas e contagens; nada de saldo nem valor investido (a reserva sai em meses).
  saude: ['mes', 'semRenda', 'gastoPct', 'projecaoPct', 'ritmo', 'reservaMeses', 'reservaFaixa', 'cartaoPctRenda', 'cartaoParcelasFuturas', 'conferirPendentes', 'orcamentosPerto', 'orcamentosEstourados'],
  'saude-orcamentos': ['grupo', 'sub', 'teto', 'gasto', 'percentualUsado', 'estado'],
  // Veículos da casa Família (docs/passagem-muse-saude-veiculos.md): só apelido, tipo e ano identificam o veículo (sem placa, marca, modelo, valor de compra nem id). Custo só agregado.
  veiculos: ['apelido', 'tipo', 'ano', 'kmAtual', 'kmAtualEm', 'consumoMedio', 'consumoUltimo', 'consumoUnidade', 'pedemAtencao', 'gastoMes', 'gastoAno', 'custoPorKmMes', 'custoPorKmAno'],
  'veiculos-vencimentos': ['nome', 'venceEm', 'estado', 'texto'],
  'veiculos-manutencao': ['item', 'estado', 'texto', 'ultimaData', 'ultimoKm'],
  // Avisos entre adultos (docs/passagem-muse-avisos-adultos.md): só os pendentes da pessoa dona da chave. Nenhum id de login, de casa ou de compromisso; só o id do próprio aviso e o nome de exibição de quem criou. No cancelamento não vêm local nem quem criou.
  avisos: ['id', 'tipo', 'versao', 'titulo', 'dia', 'horaInicio', 'horaFim', 'local', 'criadoPor'],
} as const satisfies Record<RotaDoMuse, readonly string[]>

type Item = Record<string, unknown>

// Copia só os campos da lista, e só valores simples (texto, número, verdadeiro/falso, nulo): objeto aninhado ou lista dentro do campo é descartado.
export function aplicarListaBranca(rota: RotaDoMuse, item: Item): Item {
  const saida: Item = {}
  for (const campo of CAMPOS_DO_MUSE[rota]) {
    const v = item[campo]
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) saida[campo] = v
  }
  return saida
}

export const aplicarListaBrancaEmLista = (rota: RotaDoMuse, itens: readonly Item[]): Item[] => itens.map((i) => aplicarListaBranca(rota, i))
