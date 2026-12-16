// O documento OpenAPI que o Célio entrega ao Muse. Estático: não tem dado de ninguém, por isso a rota dele abre sem chave.
// A lista de campos vem de lista-branca.ts, então o documento nunca promete um campo que a rota não entrega.

import { CAMPOS_DO_MUSE, type RotaDoMuse } from './lista-branca'
import { MESES_A_FRENTE } from '@/lib/financas/previsao'
import { MAX_CATEGORIA, MESES_PADRAO } from './orcamento'
import { DIAS_MAXIMOS, DIAS_PADRAO } from './respostas'

const campos = (rota: RotaDoMuse) => ({ type: 'object', additionalProperties: false, properties: Object.fromEntries(CAMPOS_DO_MUSE[rota].map((c) => [c, {}])) })

const ERROS = {
  '401': { description: 'Sem chave (cabeçalho Authorization ausente).' },
  '403': { description: 'Chave inválida, expirada ou revogada, ou conta bloqueada. Nas rotas de pedido, também: chave só de leitura (erro chave-sem-escopo).' },
  '429': { description: 'Pedidos demais (tente de novo em 1 minuto) ou limite de pedidos pendentes atingido (erro limite-de-pedidos).' },
  '500': { description: 'Falha interna. Nenhum dado é devolvido.' },
}

const lista = (rota: RotaDoMuse, resumo: string, parametros: object[] = [], objeto = false) => ({
  get: {
    summary: resumo,
    security: [{ chave: [] }],
    parameters: parametros,
    responses: { '200': { description: 'Lista de itens.', content: { 'application/json': { schema: objeto ? campos(rota) : { type: 'array', items: campos(rota) } } } }, '400': { description: 'Parâmetro inválido.' }, ...ERROS },
  },
})

// Rotas que PROPÕEM algo (POST). Nada entra na agenda sem o dono da chave confirmar no Levia; a resposta traz a situação do pedido.
const pedido = (rota: RotaDoMuse, resumo: string, corpo: object) => ({
  post: {
    summary: resumo,
    security: [{ chave: [] }],
    requestBody: { required: true, content: { 'application/json': { schema: corpo } } },
    responses: {
      '200': { description: 'Já existe um pedido igual aguardando confirmação; devolve o existente.', content: { 'application/json': { schema: campos(rota) } } },
      '201': { description: 'Pedido criado. Fica pendente por 24 horas até o dono da chave confirmar ou recusar no Levia.', content: { 'application/json': { schema: campos(rota) } } },
      '400': { description: 'Pedido inválido; o campo detalhe diz o que corrigir.' },
      '404': { description: 'Compromisso não encontrado (ou não foi criado pelo Muse).' },
      ...ERROS,
    },
  },
})

// POST da leitura: não é um pedido (não espera confirmação), então a resposta é só { ok, achados, expiraEm }.
const corpoDeLeitura = (resumo: string, corpo: object) => ({
  post: {
    summary: resumo,
    security: [{ chave: [] }],
    requestBody: { required: true, content: { 'application/json': { schema: corpo } } },
    responses: {
      '201': {
        description: 'Leitura gravada (substitui a anterior).',
        content: { 'application/json': { schema: { type: 'object', additionalProperties: false, properties: { ok: { type: 'boolean' }, achados: { type: 'integer' }, expiraEm: { type: 'string' } } } } },
      },
      '400': { description: 'Leitura inválida; o campo detalhe diz o que corrigir.' },
      ...ERROS,
    },
  },
})

const texto = (maximo: number) => ({ type: 'string', maxLength: maximo })

export function documentoOpenApi(urlBase: string): Record<string, unknown> {
  return {
    openapi: '3.0.3',
    info: { title: 'Levia para o Muse', version: '1', description: 'Só leitura. Uma chave pessoal, enviada em Authorization: Bearer. Nada aqui altera dado.' },
    servers: [{ url: urlBase }],
    components: { securitySchemes: { chave: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/api/muse/atencao': lista('atencao', 'O que pede atenção: atrasado, hoje e os próximos 7 dias (contas, compromissos, tarefas, lembretes e aniversários de adultos).'),
      '/api/muse/datas': lista('datas', 'Aniversários dos outros adultos da família e o aniversário de casamento, do mais próximo ao mais distante: dia da próxima vez, quantos dias faltam (faltam) e lembrarPresente (verdadeiro quando o aniversário de outro adulto está a 30 dias ou menos). Sem o ano, sem idade, sem filhos e sem o aniversário de quem tem a chave. O Presente oculto nunca é lido.'),
      '/api/muse/mes': lista(
        'mes',
        'Como está o mês: entrou, gastou (sem a fatura do cartão), faturaDoMes (a fatura que conta neste mês, paga ou em aberto), faturaPaga, sobrou (= entrou - gastou - faturaDoMes) e faturaEmAberto (0 se já foi paga). Presente oculto fica de fora da conta.',
        [{ name: 'mes', in: 'query', required: false, description: 'AAAA-MM. Padrão: o mês atual.', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } }],
        true,
      ),
      '/api/muse/contas-a-pagar': lista('contas-a-pagar', 'Contas a pagar do mês (e as atrasadas de meses anteriores, no mês atual).', [
        { name: 'mes', in: 'query', required: false, description: 'AAAA-MM. Padrão: o mês atual.', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } },
      ]),
      '/api/muse/agenda/pedidos': pedido('pedido', 'Propõe criar um compromisso (só chave com escopo "agenda"). Família toda, sem repetição. Só vale depois da confirmação no Levia.', {
        type: 'object',
        additionalProperties: false,
        required: ['titulo', 'dia'],
        properties: {
          titulo: texto(80),
          dia: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, de hoje em diante.' },
          horaInicio: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', description: 'HH:MM.' },
          horaFim: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', description: 'HH:MM, depois do início.' },
          local: texto(80),
        },
      }),
      '/api/muse/agenda/pedidos-exclusao': pedido('pedido', 'Propõe excluir um compromisso que o próprio Muse criou (só chave com escopo "agenda"). Só vale depois da confirmação no Levia.', {
        type: 'object',
        additionalProperties: false,
        required: ['compromissoId'],
        properties: { compromissoId: { type: 'string', format: 'uuid' } },
      }),
      '/api/muse/agenda/pedidos-plano': pedido(
        'pedido',
        'Propõe um plano do casal: um compromisso com valor previsto (jantar, viagem). A categoria (grupo) tem de existir no Levia (veja /api/muse/orcamentos). Nada vira compromisso nem custo antes de o dono confirmar no Levia, e é ele quem escolhe, ao confirmar, se só ele ou os dois adultos veem o plano (pode ser surpresa). Filhos nunca veem. O valor não soma nos totais do mês.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['titulo', 'dia', 'valor', 'grupo'],
          properties: {
            titulo: texto(80),
            dia: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, de hoje em diante.' },
            horaInicio: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
            horaFim: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
            local: texto(80),
            valor: { type: 'number', exclusiveMinimum: 0, maximum: 10000000, multipleOf: 0.01, description: 'Custo previsto em reais, como número (ex.: 450.5), no máximo 2 casas decimais.' },
            grupo: { ...texto(40), description: 'Categoria, como em /api/muse/orcamentos (sem diferenciar maiúsculas e acentos).' },
          },
        },
      ),
      '/api/muse/agenda/pedidos-conta': pedido(
        'pedido',
        'Propõe criar uma conta a pagar avulsa (só chave com escopo "agenda"). A categoria tem de existir no Levia (veja /api/muse/orcamentos). A conta nasce solta, sem ligação com compromisso, e só vale depois da confirmação no Levia. O Levia não paga nada.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['nome', 'valor', 'vencimento', 'grupo'],
          properties: {
            nome: { type: 'string', minLength: 2, maxLength: 30 },
            valor: { type: 'number', exclusiveMinimum: 0, maximum: 10000000, multipleOf: 0.01, description: 'Em reais, como número (ex.: 150.5), no máximo 2 casas decimais.' },
            vencimento: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, de hoje em diante.' },
            grupo: { ...texto(40), description: 'Categoria, como em /api/muse/orcamentos (sem diferenciar maiúsculas e acentos).' },
            sub: { ...texto(40), description: 'Subcategoria opcional, que já exista nessa categoria.' },
          },
        },
      ),
      '/api/muse/agenda/pedidos-gasto': pedido(
        'pedido',
        'Propõe lançar um gasto manual (só chave com escopo "agenda"), em dinheiro ou débito. A categoria, se vier, tem de existir no Levia (veja /api/muse/orcamentos). O gasto só vale depois da confirmação no Levia, não mexe na fatura do cartão e não paga nada.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['descricao', 'valor'],
          properties: {
            descricao: { type: 'string', minLength: 2, maxLength: 80 },
            valor: { type: 'number', exclusiveMinimum: 0, maximum: 10000000, multipleOf: 0.01, description: 'Em reais, como número (ex.: 42.9), no máximo 2 casas decimais.' },
            data: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, de hoje até 7 dias atrás. Sem data, vale hoje. Data futura é recusada.' },
            grupo: { ...texto(40), description: 'Categoria, como em /api/muse/orcamentos (sem diferenciar maiúsculas e acentos). Sem categoria, o gasto entra em "Outros".' },
            sub: { ...texto(40), description: 'Subcategoria opcional, que já exista nessa categoria. Exige o grupo.' },
            nota: { type: 'string', maxLength: 200, description: 'Observação opcional, só para o dono ver no Levia.' },
          },
        },
      ),
      '/api/muse/agenda/pedidos-km': pedido(
        'pedido',
        'Propõe registrar o km do painel de um veículo da Família (só chave com escopo "agenda"). O veículo é identificado só pelo apelido (veja /api/muse/veiculos). A leitura entra com o dia do pedido e o km só pode crescer. Nada é gravado antes de o dono confirmar no Levia.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['apelido', 'km'],
          properties: {
            apelido: { ...texto(40), description: 'Apelido do veículo, como em /api/muse/veiculos (sem diferenciar maiúsculas e acentos).' },
            km: { type: 'integer', minimum: 0, maximum: 2000000, description: 'Km do painel, como número inteiro (ex.: 48200). Texto como "48.200" é recusado.' },
          },
        },
      ),
      '/api/muse/agenda/pedidos-abastecimento': pedido(
        'pedido',
        'Propõe registrar um abastecimento (só chave com escopo "agenda"). O veículo é identificado só pelo apelido (veja /api/muse/veiculos). Com valor, o Levia também lança o gasto em dinheiro (Combustível) ao confirmar; sem valor, o abastecimento fica "para completar". Nada é gravado antes de o dono confirmar no Levia.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['apelido', 'quantidade', 'km', 'tanqueCheio'],
          properties: {
            apelido: { ...texto(40), description: 'Apelido do veículo, como em /api/muse/veiculos (sem diferenciar maiúsculas e acentos).' },
            data: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, de hoje até 7 dias atrás. Sem data, vale hoje. Data futura é recusada.' },
            quantidade: { type: 'number', exclusiveMinimum: 0, maximum: 1000, description: 'Litros (ou kWh, no veículo elétrico), como número (ex.: 38.5).' },
            km: { type: 'integer', minimum: 0, maximum: 2000000, description: 'Km do painel, como número inteiro. O km só pode crescer com o tempo.' },
            tanqueCheio: { type: 'boolean', description: 'Se o tanque foi enchido (usado no cálculo do consumo).' },
            valor: { type: 'number', exclusiveMinimum: 0, maximum: 10000000, multipleOf: 0.01, description: 'Opcional. Valor pago, em reais, como número (ex.: 230), no máximo 2 casas decimais.' },
          },
        },
      ),
      '/api/muse/agenda/pedidos-servico': pedido(
        'pedido',
        'Propõe registrar um serviço feito no veículo (só chave com escopo "agenda"). O veículo é identificado só pelo apelido (veja /api/muse/veiculos). Itens com o nome de um item da manutenção do veículo atualizam o status dele; no máximo UM item fora da lista é aceito (serviço avulso). Com valor, o Levia também lança o gasto em dinheiro (Manutenção) ao confirmar. Nada é gravado antes de o dono confirmar no Levia.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['apelido', 'km', 'itens'],
          properties: {
            apelido: { ...texto(40), description: 'Apelido do veículo, como em /api/muse/veiculos (sem diferenciar maiúsculas e acentos).' },
            data: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, de hoje até 7 dias atrás. Sem data, vale hoje. Data futura é recusada.' },
            km: { type: 'integer', minimum: 0, maximum: 2000000, description: 'Km do painel quando o serviço foi feito (obrigatório).' },
            itens: { type: 'array', minItems: 1, maxItems: 12, items: { type: 'string', minLength: 2, maxLength: 60 }, description: 'O que foi feito (ex.: ["Óleo e filtro"]). Use os nomes de /api/muse/veiculos (manutenção) quando existirem.' },
            valor: { type: 'number', exclusiveMinimum: 0, maximum: 10000000, multipleOf: 0.01, description: 'Opcional. Valor total pago, em reais, como número (ex.: 420), no máximo 2 casas decimais.' },
          },
        },
      ),
      '/api/muse/agenda/pedidos-vencimento': pedido(
        'pedido',
        'Propõe renovar um vencimento do veículo depois de pago (IPVA, licenciamento, seguro ou outro com nome), informando a NOVA data (só chave com escopo "agenda"). O vencimento já tem de existir no Levia e não pode ter conta a pagar aberta. A CNH não passa pelo Muse. Com valor, o Levia também lança o gasto em dinheiro ao confirmar. Nada é gravado antes de o dono confirmar no Levia.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['apelido', 'tipo', 'novaData'],
          properties: {
            apelido: { ...texto(40), description: 'Apelido do veículo, como em /api/muse/veiculos (sem diferenciar maiúsculas e acentos).' },
            tipo: { type: 'string', enum: ['ipva', 'licenciamento', 'seguro', 'outro'] },
            nome: { type: 'string', minLength: 2, maxLength: 60, description: 'Só no tipo "outro": o nome do vencimento (ex.: Vistoria). Nos demais tipos não pode ser enviado.' },
            novaData: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, depois da data atual do vencimento.' },
            valor: { type: 'number', exclusiveMinimum: 0, maximum: 10000000, multipleOf: 0.01, description: 'Opcional. Valor pago, em reais, como número (ex.: 1200), no máximo 2 casas decimais.' },
          },
        },
      ),
      '/api/muse/agenda/pedidos/{id}': {
        get: {
          summary: 'Situação de um pedido: pendente, confirmado, recusado ou expirado. Só pedidos da própria chave.',
          security: [{ chave: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'O pedido.', content: { 'application/json': { schema: campos('pedido') } } }, '404': { description: 'Pedido não encontrado.' }, ...ERROS },
        },
      },
      '/api/muse/agenda/criados-pelo-muse': lista('criados-pelo-muse', 'Compromissos futuros que o próprio Muse criou (para escolher qual propor excluir). Só chave com escopo "agenda".'),
      '/api/muse/avisos': lista('avisos', 'Avisos pendentes de compromissos para o dono da chave (criado, alterado ou cancelado), os mais antigos primeiro, no máximo 20. Só os da própria pessoa; qualquer escopo. Depois de avisar a pessoa, marque cada um como entregue. Consulte de tempos em tempos: o Levia não chama o Muse.'),
      '/api/muse/avisos/{id}/entregue': {
        post: {
          summary: 'Marca um aviso como entregue (só chave com escopo "agenda"). Pode repetir sem problema. Mede a entrega, não a leitura.',
          security: [{ chave: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            '200': { description: 'Aviso marcado como entregue (ou já estava).', content: { 'application/json': { schema: { type: 'object', additionalProperties: false, properties: { ok: { type: 'boolean' } } } } } },
            '404': { description: 'Aviso não encontrado (inexistente ou de outra pessoa; a resposta é a mesma).' },
            ...ERROS,
          },
        },
      },
      '/api/muse/orcamentos': lista(
        'orcamentos',
        'Orçamentos do mês: uma linha por teto, da categoria (sub nula) e de cada subcategoria que tem teto, com gasto, percentualUsado (pode passar de 100) e restante (negativo = estourou). Gasto pela data da compra; presente oculto fora da conta.',
        [{ name: 'mes', in: 'query', required: false, description: 'AAAA-MM. Padrão: o mês atual.', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } }],
      ),
      '/api/muse/orcamentos/impacto': {
        get: {
          summary: 'Cabe no orçamento? O Levia calcula o impacto de um valor numa categoria no mês; use o resultado como está e só explique. Sem teto na categoria, teto, restante, restanteAposValor e cabe vêm nulos. Mês futuro usa o gasto previsto. Nada é gravado.',
          security: [{ chave: [] }],
          parameters: [
            { name: 'categoria', in: 'query', required: true, description: 'Nome da categoria, como em /api/muse/orcamentos ou /api/muse/gastos-por-categoria (sem diferenciar maiúsculas e acentos).', schema: { type: 'string', minLength: 1, maxLength: MAX_CATEGORIA } },
            { name: 'valor', in: 'query', required: true, description: 'Valor em reais, positivo, com ponto e até 2 casas (ex.: 150.50).', schema: { type: 'string', pattern: '^\\d{1,9}(\\.\\d{1,2})?$' } },
            { name: 'mes', in: 'query', required: false, description: 'AAAA-MM, do mês atual até 12 meses à frente (ou meses passados). Padrão: o mês atual.', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } },
          ],
          responses: {
            '200': { description: 'O impacto.', content: { 'application/json': { schema: campos('impacto') } } },
            '400': { description: 'Parâmetro inválido.' },
            '404': { description: 'Categoria desconhecida (erro categoria-desconhecida); confira o nome em /api/muse/orcamentos.' },
            ...ERROS,
          },
        },
      },
      '/api/muse/analise': {
        get: {
          summary:
            'A análise do Levia, já calculada (use como está e só explique): pontos de atenção (teto no limite ou estourado, conta atrasada ou vencendo hoje, sobra do mês negativa), mês contra mês por categoria até o mesmo dia do mês anterior (variacaoPercentual nula = categoria sem gasto antes), próximos 7 dias (contas, compromissos e tarefas) e frases prontas. Sem parâmetros, sem IA, só leitura.',
          security: [{ chave: [] }],
          responses: {
            '200': {
              description: 'A análise.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      ...campos('analise').properties,
                      atencao: { type: 'array', items: campos('analise-atencao') },
                      comparativo: { type: 'array', items: campos('analise-comparativo') },
                      proximosDias: { type: 'array', items: campos('analise-proximos') },
                      frases: { type: 'array', items: campos('analise-frases') },
                    },
                  },
                },
              },
            },
            ...ERROS,
          },
        },
      },
      '/api/muse/analise/leitura': corpoDeLeitura(
        'DEVOLVE ao Levia a sua leitura (só chave com escopo "agenda"): até 5 achados que o dono vê na tela Análises, em "Leitura do Muse", com a data e o aviso de que o Levia não conferiu o texto. Use antes /api/muse/analise, /api/muse/mes, /api/muse/saude e /api/muse/contas-a-pagar; explique a CAUSA e diga o que fazer. Só a mais recente fica (uma nova substitui a anterior) e vale 7 dias. Texto puro: link ou endereço de site é recusado. Não muda nenhum dado do Levia.',
        {
          type: 'object',
          additionalProperties: false,
          required: ['achados'],
          properties: {
            achados: {
              type: 'array',
              minItems: 1,
              maxItems: 5,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['titulo', 'causa', 'acao', 'tela'],
                properties: {
                  titulo: { type: 'string', minLength: 2, maxLength: 80 },
                  causa: { type: 'string', minLength: 1, maxLength: 280, description: 'O que está causando o problema, com os números que você leu.' },
                  acao: { type: 'string', minLength: 1, maxLength: 200, description: 'O que o dono deve fazer.' },
                  tela: { type: 'string', enum: ['renda', 'cartao', 'mes', 'orcamentos', 'pagar', 'saude'], description: 'A tela do Levia onde se resolve.' },
                  urgente: { type: 'boolean', description: 'Padrão false.' },
                },
              },
            },
          },
        },
      ),
      '/api/muse/saude': {
        get: {
          summary:
            'A Saúde financeira do mês, já calculada como na aba Saúde do Levia (use como está e só explique): gastoPct e projecaoPct são percentuais da renda cadastrada (nulos sem renda); ritmo é tranquilo, atencao ou estourado; reservaMeses diz por quantos meses a reserva cobre o gasto médio e reservaFaixa é baixa, boa ou forte (sem saldo nem valor investido); cartaoPctRenda é o peso da fatura na renda e cartaoParcelasFuturas o que já está parcelado para os próximos meses; conferirPendentes é só a quantidade de lançamentos a conferir; orcamentosEmAlerta são os 5 tetos com maior percentual usado (estado ok, perto ou estourou). Sem parâmetros, só leitura.',
          security: [{ chave: [] }],
          responses: {
            '200': {
              description: 'A Saúde do mês.',
              content: { 'application/json': { schema: { type: 'object', additionalProperties: false, properties: { ...campos('saude').properties, orcamentosEmAlerta: { type: 'array', items: campos('saude-orcamentos') } } } } },
            },
            ...ERROS,
          },
        },
      },
      '/api/muse/veiculos': {
        get: {
          summary:
            'Veículos ativos da casa Família, já calculados como na tela Veículos do Levia (use como está e só explique). Cada veículo traz apelido, tipo e ano (placa, marca e modelo não saem), kmAtual e a data dele, consumoMedio e consumoUltimo (consumoUnidade km/l ou km/kWh; nulos sem dois tanques cheios), pedemAtencao (vencimentos vencidos ou perto, e itens de manutenção atrasados ou perto), gastoMes e gastoAno em reais, custoPorKmMes e custoPorKmAno (nulos sem km rodado), vencimentos (IPVA, licenciamento, seguro e outros, com estado vencido, perto, em_dia ou pago) e manutencao (itens com estado atrasada, perto, sem_registro ou em_dia). Sem compras individuais. A CNH e os veículos do espaço Meu não saem. Sem parâmetros, só leitura.',
          security: [{ chave: [] }],
          responses: {
            '200': {
              description: 'Lista de veículos.',
              content: {
                'application/json': {
                  schema: {
                    type: 'array',
                    items: { type: 'object', additionalProperties: false, properties: { ...campos('veiculos').properties, vencimentos: { type: 'array', items: campos('veiculos-vencimentos') }, manutencao: { type: 'array', items: campos('veiculos-manutencao') } } },
                  },
                },
              },
            },
            ...ERROS,
          },
        },
      },
      '/api/muse/gastos-por-categoria': lista(
        'gastos-por-categoria',
        'Gasto do mês por categoria e subcategoria (só o total; sub nula = sem subcategoria). A soma das linhas de uma categoria é o gasto dela. Sem lançamentos individuais.',
        [{ name: 'mes', in: 'query', required: false, description: 'AAAA-MM. Padrão: o mês atual.', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } }],
      ),
      '/api/muse/previsao': lista('previsao', 'Previsão dos próximos meses: entra (renda cadastrada, nula se não houver), sai (gasto previsto) e sobra (nula sem renda). Projetos ficam de fora.', [
        { name: 'meses', in: 'query', required: false, description: `Quantos meses à frente, a partir do próximo. Padrão ${MESES_PADRAO}, máximo ${MESES_A_FRENTE}.`, schema: { type: 'integer', minimum: 1, maximum: MESES_A_FRENTE, default: MESES_PADRAO } },
      ]),
      '/api/muse/agenda': lista('agenda', 'Compromissos, tarefas e lista de compras da família.', [
        { name: 'dias', in: 'query', required: false, description: `Quantos dias à frente. Padrão ${DIAS_PADRAO}, máximo ${DIAS_MAXIMOS}.`, schema: { type: 'integer', minimum: 1, maximum: DIAS_MAXIMOS, default: DIAS_PADRAO } },
      ]),
    },
  }
}
