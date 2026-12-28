// Conector do Claude, PR 1: o catálogo de ferramentas do servidor MCP do Levia. Só dados e regras puras.
// Três tipos (decisão do Célio em 28/12):
// - leitura: só consulta, com as mesmas listas brancas e exclusões do Muse;
// - pedido: o Claude PROPÕE (gasto, conta a pagar, compromisso, veículo) e nada entra sem o dono confirmar no Levia;
// - direta: lista de compras, tarefas e lembretes do Quadro entram na hora, porque se desfazem fácil.
// Os nomes e campos de entrada dos pedidos são os mesmos das rotas do Muse, para reaproveitar as validações de lib/muse.

import { podeEscrever } from './permissao'

export type TipoDaFerramenta = 'leitura' | 'pedido' | 'direta'

type Propriedade = { type: 'string' | 'number' | 'integer' | 'boolean' | 'array'; description: string; items?: { type: 'string' }; enum?: readonly string[] }
export type EsquemaDeEntrada = { type: 'object'; properties: Record<string, Propriedade>; required: readonly string[]; additionalProperties: false }

export type Ferramenta = {
  nome: string
  titulo: string
  descricao: string
  tipo: TipoDaFerramenta
  entrada: EsquemaDeEntrada
}

// Dicas que o MCP manda ao Claude junto com cada ferramenta. Nenhuma ferramenta sai do Levia (openWorldHint falso).
export type DicasDaFerramenta = { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: false }

const esquema = (properties: Record<string, Propriedade> = {}, required: readonly string[] = []): EsquemaDeEntrada => ({ type: 'object', properties, required, additionalProperties: false })

const MES: Propriedade = { type: 'string', description: 'Mês no formato AAAA-MM. Sem ele, o mês atual.' }
const DIA = (o: string): Propriedade => ({ type: 'string', description: `${o} no formato AAAA-MM-DD.` })
const HORA = (o: string): Propriedade => ({ type: 'string', description: `${o} no formato HH:MM (24 horas).` })
const VALOR: Propriedade = { type: 'number', description: 'Valor em reais, com até 2 casas decimais (ex.: 42.9).' }
const GRUPO: Propriedade = { type: 'string', description: 'Categoria do Levia, como aparece em ver_orcamentos.' }
const SUB: Propriedade = { type: 'string', description: 'Subcategoria (opcional; exige a categoria).' }
const APELIDO: Propriedade = { type: 'string', description: 'Apelido do veículo, como aparece em ver_veiculos.' }
const ID: Propriedade = { type: 'string', description: 'O id devolvido pela ferramenta de leitura.' }

const AVISO_DO_PEDIDO = 'Nada entra no Levia agora: o pedido fica aguardando a pessoa confirmar no app por 24 horas. Use ver_pedido para saber se foi confirmado.'

export const FERRAMENTAS: readonly Ferramenta[] = [
  // ---- leitura ----
  { nome: 'ver_o_que_pede_atencao', titulo: 'O que pede atenção', tipo: 'leitura', entrada: esquema(), descricao: 'O que está atrasado, vence hoje ou nos próximos 7 dias: contas, compromissos, tarefas, lembretes e aniversários dos adultos.' },
  { nome: 'ver_resumo_do_mes', titulo: 'Resumo do mês', tipo: 'leitura', entrada: esquema({ mes: MES }), descricao: 'Quanto entrou, quanto foi gasto, a fatura do cartão e quanto sobrou no mês.' },
  { nome: 'ver_contas_a_pagar', titulo: 'Contas a pagar', tipo: 'leitura', entrada: esquema({ mes: MES }), descricao: 'Contas do mês: pendentes, pagas e atrasadas. valor é o do mês (o pago, o ajustado ou o estimado); valorDaConta é o estimado da conta.' },
  { nome: 'ver_agenda', titulo: 'Agenda', tipo: 'leitura', entrada: esquema({ dias: { type: 'integer', description: 'Quantos dias à frente (1 a 31). Sem ele, 7.' } }), descricao: 'Compromissos, tarefas, lista de compras e datas dos adultos nos próximos dias.' },
  { nome: 'ver_orcamentos', titulo: 'Orçamentos', tipo: 'leitura', entrada: esquema({ mes: MES }), descricao: 'Cada teto de gasto por categoria: quanto foi usado e quanto resta.' },
  { nome: 'ver_gastos_por_categoria', titulo: 'Gastos por categoria', tipo: 'leitura', entrada: esquema({ mes: MES }), descricao: 'Total gasto por categoria e subcategoria no mês, sem lançamentos individuais.' },
  { nome: 'ver_previsao', titulo: 'Previsão dos próximos meses', tipo: 'leitura', entrada: esquema({ meses: { type: 'integer', description: 'Quantos meses à frente (1 a 12). Sem ele, 3.' } }), descricao: 'Para cada mês futuro: quanto deve entrar, sair e sobrar.' },
  {
    nome: 'ver_se_cabe_no_orcamento',
    titulo: 'Cabe no orçamento?',
    tipo: 'leitura',
    entrada: esquema({ categoria: GRUPO, valor: VALOR, mes: MES }, ['categoria', 'valor']),
    descricao: 'Calcula se um valor cabe no teto de uma categoria e quanto sobra no mês. Nada é gravado.',
  },
  { nome: 'ver_analise_do_mes', titulo: 'Análise do mês', tipo: 'leitura', entrada: esquema(), descricao: 'A mesma análise da tela Análises: comparação com o mês anterior, o que pede atenção e os próximos dias.' },
  { nome: 'ver_datas_da_familia', titulo: 'Datas da família', tipo: 'leitura', entrada: esquema(), descricao: 'Aniversários dos adultos e de casamento, com quantos dias faltam.' },
  { nome: 'ver_saude_financeira', titulo: 'Saúde financeira', tipo: 'leitura', entrada: esquema(), descricao: 'A aba Saúde: ritmo de gasto, reserva em meses, peso do cartão e orçamentos perto do limite.' },
  { nome: 'ver_veiculos', titulo: 'Veículos', tipo: 'leitura', entrada: esquema(), descricao: 'Veículos da família: km, consumo, vencimentos, manutenção e custo.' },
  { nome: 'ver_lista_de_compras', titulo: 'Lista de compras', tipo: 'leitura', entrada: esquema(), descricao: 'Itens da lista de compras do Quadro, por loja, e os comprados há pouco.' },
  { nome: 'ver_tarefas', titulo: 'Tarefas', tipo: 'leitura', entrada: esquema(), descricao: 'Tarefas dos adultos no Quadro: a fazer, atrasadas e feitas há pouco.' },
  { nome: 'ver_lembretes', titulo: 'Lembretes', tipo: 'leitura', entrada: esquema(), descricao: 'Seus lembretes e os da família no Quadro.' },
  { nome: 'ver_pedido', titulo: 'Situação de um pedido', tipo: 'leitura', entrada: esquema({ id: ID }, ['id']), descricao: 'Se um pedido feito pelo Claude está pendente, foi confirmado, recusado ou expirou.' },
  { nome: 'ver_compromissos_criados_pelo_claude', titulo: 'Compromissos criados pelo Claude', tipo: 'leitura', entrada: esquema(), descricao: 'Compromissos futuros que entraram por pedido do Claude. Só estes podem ser excluídos por ele.' },

  // ---- pedidos (a pessoa confirma no Levia) ----
  {
    nome: 'propor_compromisso',
    titulo: 'Propor compromisso',
    tipo: 'pedido',
    entrada: esquema({ titulo: { type: 'string', description: 'O que é (até 80 letras).' }, dia: DIA('Dia'), horaInicio: HORA('Início'), horaFim: HORA('Fim'), local: { type: 'string', description: 'Onde (até 80 letras).' } }, ['titulo', 'dia']),
    descricao: `Propõe um compromisso para a família toda. ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_compromisso_com_custo',
    titulo: 'Propor compromisso com custo',
    tipo: 'pedido',
    entrada: esquema(
      { titulo: { type: 'string', description: 'O que é (até 80 letras).' }, dia: DIA('Dia'), horaInicio: HORA('Início'), horaFim: HORA('Fim'), local: { type: 'string', description: 'Onde (até 80 letras).' }, valor: VALOR, grupo: GRUPO },
      ['titulo', 'dia', 'valor', 'grupo'],
    ),
    descricao: `Propõe um compromisso com o gasto previsto (ex.: jantar fora, R$ 200, Lazer). ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_excluir_compromisso',
    titulo: 'Propor excluir compromisso',
    tipo: 'pedido',
    entrada: esquema({ compromissoId: { type: 'string', description: 'O id de ver_compromissos_criados_pelo_claude.' } }, ['compromissoId']),
    descricao: `Propõe excluir um compromisso que entrou por pedido do Claude. Os criados no app nunca. ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_gasto',
    titulo: 'Propor gasto',
    tipo: 'pedido',
    entrada: esquema(
      { descricao: { type: 'string', description: 'O que foi (2 a 80 letras).' }, valor: VALOR, data: DIA('Data do gasto, de hoje ou dos últimos 7 dias'), grupo: GRUPO, sub: SUB, nota: { type: 'string', description: 'Nota livre (até 200 letras).' } },
      ['descricao', 'valor'],
    ),
    descricao: `Propõe um gasto em dinheiro ou débito no espaço Família. ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_conta_a_pagar',
    titulo: 'Propor conta a pagar',
    tipo: 'pedido',
    entrada: esquema({ nome: { type: 'string', description: 'Nome da conta.' }, valor: VALOR, vencimento: DIA('Vencimento, de hoje em diante'), grupo: GRUPO, sub: SUB }, ['nome', 'valor', 'vencimento', 'grupo']),
    descricao: `Propõe uma conta a pagar avulsa. ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_valor_da_conta',
    titulo: 'Propor novo valor de conta',
    tipo: 'pedido',
    entrada: esquema(
      {
        id: { type: 'string', description: 'O id da conta como veio em ver_contas_a_pagar (conta:<id>:<AAAA-MM>); o mês do id é o mês que muda no alcance mes.' },
        valor: { type: 'number', description: 'Novo valor em reais, com até 2 casas decimais (ex.: 236.55).' },
        alcance: { type: 'string', enum: ['mes', 'conta'], description: 'mes: só aquele mês (ex.: a fatura chegou). conta: o valor estimado, que vale para todos os meses sem valor próprio (ex.: o plano mudou de preço).' },
      },
      ['id', 'valor', 'alcance'],
    ),
    descricao: `Propõe mudar o valor de uma conta a pagar que já existe, só de um mês ou da conta toda. Não muda o vencimento nem conta já paga. ${AVISO_DO_PEDIDO}`,
  },
  { nome: 'propor_km', titulo: 'Propor km do veículo', tipo: 'pedido', entrada: esquema({ apelido: APELIDO, km: { type: 'integer', description: 'Km do painel.' } }, ['apelido', 'km']), descricao: `Propõe registrar o km atual de um veículo. ${AVISO_DO_PEDIDO}` },
  {
    nome: 'propor_abastecimento',
    titulo: 'Propor abastecimento',
    tipo: 'pedido',
    entrada: esquema(
      { apelido: APELIDO, data: DIA('Data, de hoje ou dos últimos 7 dias'), quantidade: { type: 'number', description: 'Litros (ou kWh no elétrico).' }, km: { type: 'integer', description: 'Km do painel.' }, tanqueCheio: { type: 'boolean', description: 'Se encheu o tanque.' }, valor: VALOR },
      ['apelido', 'quantidade', 'km'],
    ),
    descricao: `Propõe registrar um abastecimento. ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_servico_do_veiculo',
    titulo: 'Propor serviço do veículo',
    tipo: 'pedido',
    entrada: esquema({ apelido: APELIDO, data: DIA('Data, de hoje ou dos últimos 7 dias'), km: { type: 'integer', description: 'Km do painel.' }, itens: { type: 'array', items: { type: 'string' }, description: 'De 1 a 12 itens do plano do veículo (ex.: ["Óleo e filtro"]).' }, valor: VALOR }, ['apelido', 'km', 'itens']),
    descricao: `Propõe registrar uma manutenção. ${AVISO_DO_PEDIDO}`,
  },
  {
    nome: 'propor_vencimento_do_veiculo',
    titulo: 'Propor vencimento pago',
    tipo: 'pedido',
    entrada: esquema(
      { apelido: APELIDO, tipo: { type: 'string', enum: ['ipva', 'licenciamento', 'seguro', 'outro'], description: 'Tipo do vencimento. A CNH não passa pelo Claude.' }, nome: { type: 'string', description: 'Só para o tipo outro.' }, novaData: DIA('Próximo vencimento'), valor: VALOR },
      ['apelido', 'tipo', 'novaData'],
    ),
    descricao: `Propõe marcar um vencimento do veículo como pago e renovar a data. ${AVISO_DO_PEDIDO}`,
  },

  // ---- direta (Quadro) ----
  {
    nome: 'adicionar_item_de_compra',
    titulo: 'Adicionar à lista de compras',
    tipo: 'direta',
    entrada: esquema({ nome: { type: 'string', description: 'O que falta comprar (até 80 letras).' }, loja: { type: 'string', description: 'Onde comprar (até 40 letras).' }, quantidade: { type: 'string', description: 'Quanto (até 30 letras, ex.: "2 kg").' } }, ['nome']),
    descricao: 'Põe um item na lista de compras da família. Entra na hora.',
  },
  {
    nome: 'marcar_item_comprado',
    titulo: 'Marcar item como comprado',
    tipo: 'direta',
    entrada: esquema({ id: ID, comprado: { type: 'boolean', description: 'true marca como comprado; false volta para a lista.' } }, ['id', 'comprado']),
    descricao: 'Marca ou desmarca um item da lista de compras. Entra na hora.',
  },
  {
    nome: 'criar_tarefa',
    titulo: 'Criar tarefa',
    tipo: 'direta',
    entrada: esquema({ titulo: { type: 'string', description: 'O que fazer (até 80 letras).' }, prazo: DIA('Prazo, de hoje em diante'), repeteSemanal: { type: 'boolean', description: 'Se repete toda semana.' } }, ['titulo', 'prazo']),
    descricao: 'Cria uma tarefa para a própria pessoa conectada. Entra na hora.',
  },
  { nome: 'marcar_tarefa_feita', titulo: 'Marcar tarefa como feita', tipo: 'direta', entrada: esquema({ id: ID }, ['id']), descricao: 'Marca como feita uma tarefa da própria pessoa conectada. Entra na hora.' },
  {
    nome: 'criar_lembrete',
    titulo: 'Criar lembrete',
    tipo: 'direta',
    entrada: esquema(
      {
        titulo: { type: 'string', description: 'Do que lembrar (até 80 letras).' },
        dia: DIA('Dia, de hoje em diante'),
        hora: HORA('Hora (opcional)'),
        repete: { type: 'string', enum: ['nao', 'semanal', 'quinzenal', 'mensal', 'anual'], description: 'Como se repete. Sem ele, não repete.' },
        daFamilia: { type: 'boolean', description: 'true mostra para toda a família; sem ele, só para a pessoa.' },
      },
      ['titulo', 'dia'],
    ),
    descricao: 'Cria um lembrete para a própria pessoa conectada. Entra na hora.',
  },
  { nome: 'marcar_lembrete_feito', titulo: 'Marcar lembrete como feito', tipo: 'direta', entrada: esquema({ id: ID }, ['id']), descricao: 'Marca como feito um lembrete da própria pessoa conectada. Entra na hora.' },
]

export const NOMES_DAS_FERRAMENTAS: readonly string[] = FERRAMENTAS.map((f) => f.nome)

export const acharFerramenta = (nome: unknown): Ferramenta | null => (typeof nome === 'string' ? (FERRAMENTAS.find((f) => f.nome === nome) ?? null) : null)

// Ferramenta desconhecida nunca passa. Pedido e direta exigem a conexão com escrita.
export function podeUsarFerramenta(nome: unknown, permissao: unknown): boolean {
  const f = acharFerramenta(nome)
  if (!f) return false
  return f.tipo === 'leitura' || podeEscrever(permissao)
}

// Só as ferramentas que a conexão pode usar aparecem para o Claude (a conexão só de leitura nem vê as de escrita).
export const ferramentasDaConexao = (permissao: unknown): Ferramenta[] => FERRAMENTAS.filter((f) => podeUsarFerramenta(f.nome, permissao))

// Pedido não muda nada até a confirmação; direta muda, mas nada apaga. Marcar é idempotente.
export function dicasDaFerramenta(f: Ferramenta): DicasDaFerramenta {
  return {
    readOnlyHint: f.tipo === 'leitura',
    destructiveHint: false,
    idempotentHint: f.tipo === 'leitura' || f.nome.startsWith('marcar_'),
    openWorldHint: false,
  }
}
