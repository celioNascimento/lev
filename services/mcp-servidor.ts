import { acharFerramenta, ferramentasDaConexao, podeUsarFerramenta } from '@/lib/mcp/ferramentas'
import {
  ERRO_INTERNO,
  ERRO_METODO,
  ERRO_PARAMETROS,
  conferirEntrada,
  ehNotificacao,
  erro,
  erroDaFerramenta,
  ferramentaParaMcp,
  lerChamada,
  respostaDoInitialize,
  resultado,
  resultadoDaFerramenta,
  type Resposta,
} from '@/lib/mcp/protocolo'
import type { ContextoDoMcp } from './mcp-acesso'
import { ErroDeUso } from './mcp-leituras'

// Conector do Claude, PRs 3 e 4: responde uma mensagem MCP de quem já passou pelo login (ver mcp-acesso.ts).
// Só lista e executa as ferramentas que a conexão pode usar E que já estão prontas.

export type DependenciasDoServidor = {
  prontas: ReadonlySet<string>
  executar: (nome: string, ctx: ContextoDoMcp, entrada: Record<string, unknown>) => Promise<unknown>
  versaoDoApp: string
}

export const TEXTO_SO_LEITURA = 'Esta conexão com o Levia é só de leitura. Para mudar, desligue em Configurações > Aplicativos conectados e conecte de novo escolhendo leitura e escrita.'
export const TEXTO_FALHA_DA_FERRAMENTA = 'O Levia não conseguiu responder isso agora. Tente de novo em instantes.'

// Devolve a resposta JSON-RPC, ou nulo quando a mensagem é uma notificação (o HTTP responde 202 sem corpo).
export async function responderMcp(texto: string, ctx: ContextoDoMcp, dep: DependenciasDoServidor): Promise<Resposta | null> {
  const lida = lerChamada(texto)
  if (!lida.ok) return lida.resposta
  const c = lida.chamada
  if (ehNotificacao(c)) return null
  if (c.id === null) return erro(null, ERRO_METODO, 'Método desconhecido.')

  switch (c.metodo) {
    case 'initialize':
      return resultado(c.id, respostaDoInitialize(c.params, dep.versaoDoApp))
    case 'ping':
      return resultado(c.id, {})
    case 'tools/list':
      return resultado(c.id, { tools: ferramentasDaConexao(ctx.permissao).filter((f) => dep.prontas.has(f.nome)).map(ferramentaParaMcp) })
    case 'tools/call':
      return chamarFerramenta(c.id, c.params, ctx, dep)
    default:
      return erro(c.id, ERRO_METODO, 'Método desconhecido.')
  }
}

async function chamarFerramenta(id: string | number, params: Record<string, unknown>, ctx: ContextoDoMcp, dep: DependenciasDoServidor): Promise<Resposta> {
  const f = acharFerramenta(params.name)
  // Ferramenta que não existe, ou ainda não está pronta: para o Claude, é a mesma coisa.
  if (!f || !dep.prontas.has(f.nome)) return erro(id, ERRO_PARAMETROS, 'Ferramenta desconhecida.')
  if (!podeUsarFerramenta(f.nome, ctx.permissao)) return resultado(id, erroDaFerramenta(TEXTO_SO_LEITURA))
  const problema = conferirEntrada(f.entrada, params.arguments)
  if (problema) return resultado(id, erroDaFerramenta(problema))
  try {
    const dados = await dep.executar(f.nome, ctx, (params.arguments as Record<string, unknown> | undefined) ?? {})
    return resultado(id, resultadoDaFerramenta(dados))
  } catch (e) {
    if (e instanceof ErroDeUso) return resultado(id, erroDaFerramenta(e.message))
    console.error('Falha na ferramenta do MCP:', f.nome, e instanceof Error ? e.message : 'erro desconhecido')
    return erro(id, ERRO_INTERNO, TEXTO_FALHA_DA_FERRAMENTA)
  }
}
