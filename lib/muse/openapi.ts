// O documento OpenAPI que o Célio entrega ao Muse. Estático: não tem dado de ninguém, por isso a rota dele abre sem chave.
// A lista de campos vem de lista-branca.ts, então o documento nunca promete um campo que a rota não entrega.

import { CAMPOS_DO_MUSE, type RotaDoMuse } from './lista-branca'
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

const texto = (maximo: number) => ({ type: 'string', maxLength: maximo })

export function documentoOpenApi(urlBase: string): Record<string, unknown> {
  return {
    openapi: '3.0.3',
    info: { title: 'Levia para o Muse', version: '1', description: 'Só leitura. Uma chave pessoal, enviada em Authorization: Bearer. Nada aqui altera dado.' },
    servers: [{ url: urlBase }],
    components: { securitySchemes: { chave: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/api/muse/atencao': lista('atencao', 'O que pede atenção: atrasado, hoje e os próximos 7 dias (contas, compromissos, tarefas, lembretes e aniversários de adultos).'),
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
      '/api/muse/agenda/pedidos/{id}': {
        get: {
          summary: 'Situação de um pedido: pendente, confirmado, recusado ou expirado. Só pedidos da própria chave.',
          security: [{ chave: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'O pedido.', content: { 'application/json': { schema: campos('pedido') } } }, '404': { description: 'Pedido não encontrado.' }, ...ERROS },
        },
      },
      '/api/muse/agenda/criados-pelo-muse': lista('criados-pelo-muse', 'Compromissos futuros que o próprio Muse criou (para escolher qual propor excluir). Só chave com escopo "agenda".'),
      '/api/muse/agenda': lista('agenda', 'Compromissos, tarefas e lista de compras da família.', [
        { name: 'dias', in: 'query', required: false, description: `Quantos dias à frente. Padrão ${DIAS_PADRAO}, máximo ${DIAS_MAXIMOS}.`, schema: { type: 'integer', minimum: 1, maximum: DIAS_MAXIMOS, default: DIAS_PADRAO } },
      ]),
    },
  }
}
