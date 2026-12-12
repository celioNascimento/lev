// O documento OpenAPI que o Célio entrega ao Muse. Estático: não tem dado de ninguém, por isso a rota dele abre sem chave.
// A lista de campos vem de lista-branca.ts, então o documento nunca promete um campo que a rota não entrega.

import { CAMPOS_DO_MUSE, type RotaDoMuse } from './lista-branca'
import { DIAS_MAXIMOS, DIAS_PADRAO } from './respostas'

const campos = (rota: RotaDoMuse) => ({ type: 'object', additionalProperties: false, properties: Object.fromEntries(CAMPOS_DO_MUSE[rota].map((c) => [c, {}])) })

const ERROS = {
  '401': { description: 'Sem chave (cabeçalho Authorization ausente).' },
  '403': { description: 'Chave inválida, expirada ou revogada, ou conta bloqueada.' },
  '429': { description: 'Pedidos demais. Tente de novo em 1 minuto.' },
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
      '/api/muse/agenda': lista('agenda', 'Compromissos, tarefas e lista de compras da família.', [
        { name: 'dias', in: 'query', required: false, description: `Quantos dias à frente. Padrão ${DIAS_PADRAO}, máximo ${DIAS_MAXIMOS}.`, schema: { type: 'integer', minimum: 1, maximum: DIAS_MAXIMOS, default: DIAS_PADRAO } },
      ]),
    },
  }
}
