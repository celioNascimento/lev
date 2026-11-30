import { diaLocal } from './classificar'
import { formatarAtualizacao } from './formatar'

// Estado de cada banco conectado, em palavras simples. Regra pura: sem rede, sem relógio (o `hoje` vem de fora).

export type ConexaoBruta = {
  id: string
  itemId: string // id da conexão no Pluggy
  apelido: string
  status: string | null // o que o Pluggy informou na última leitura
  ultimaLeituraEm: string | null
  autorizacaoExpiraEm: string | null
  contas: string[] // nomes das contas e cartões lidos desta conexão
}

export type EstadoConexao = 'carregando' | 'pronto' | 'reconectar' | 'vencida'

// podeRemover: só conexão que nunca carregou nada (sem leitura e sem contas) e que não vem das variáveis da Vercel.
export type ConexaoParaTela = { id: string; titulo: string; estado: EstadoConexao; texto: string; podeRemover: boolean }

// Estados do Pluggy em que a pessoa precisa agir (entrar de novo, responder ao banco).
const PRECISA_DA_PESSOA = new Set(['LOGIN_ERROR', 'OUTDATED', 'WAITING_USER_INPUT', 'WAITING_USER_ACTION'])

export function estadoDaConexao(c: Pick<ConexaoBruta, 'status' | 'ultimaLeituraEm' | 'autorizacaoExpiraEm'>, hoje: string): EstadoConexao {
  if (c.autorizacaoExpiraEm && diaLocal(c.autorizacaoExpiraEm) < hoje) return 'vencida'
  if (c.status && PRECISA_DA_PESSOA.has(c.status)) return 'reconectar'
  if (!c.ultimaLeituraEm) return 'carregando'
  return 'pronto'
}

export function montarConexoes(brutas: ConexaoBruta[], hoje: string, daVercel: string[] = []): ConexaoParaTela[] {
  return brutas.map((c) => {
    const estado = estadoDaConexao(c, hoje)
    const texto =
      estado === 'carregando' ? 'Carregando os dados… pode levar alguns minutos. Você pode fechar a tela.'
      : estado === 'reconectar' ? 'Precisa reconectar no Meu Pluggy.'
      : estado === 'vencida' ? 'A autorização venceu. Reconecte no Meu Pluggy.'
      : `Pronto · atualizado ${formatarAtualizacao(c.ultimaLeituraEm as string, hoje)}`
    const podeRemover = !c.ultimaLeituraEm && c.contas.length === 0 && !daVercel.includes(c.itemId)
    return { id: c.id, titulo: c.contas.length > 0 ? c.contas.join(', ') : c.apelido, estado, texto, podeRemover }
  })
}
