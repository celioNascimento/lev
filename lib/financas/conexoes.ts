import { diaLocal } from './classificar'
import type { EstadoDoConsentimento } from '@/lib/legal/open-finance'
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
  pausada?: boolean // a pessoa retirou o consentimento do Open Finance: o Levia não lê mais esta conexão
}

export type EstadoConexao = 'carregando' | 'pronto' | 'reconectar' | 'vencida' | 'pausada'

// podeRemover: só conexão que nunca carregou nada (sem leitura e sem contas) e que não vem das variáveis da Vercel.
// consentimento: ausente quando a tela não pediu essa informação.
export type ConexaoParaTela = { id: string; titulo: string; estado: EstadoConexao; texto: string; podeRemover: boolean; consentimento?: EstadoDoConsentimento }

// Estados do Pluggy em que a pessoa precisa agir (entrar de novo, responder ao banco).
const PRECISA_DA_PESSOA = new Set(['LOGIN_ERROR', 'OUTDATED', 'WAITING_USER_INPUT', 'WAITING_USER_ACTION'])

export function estadoDaConexao(c: Pick<ConexaoBruta, 'status' | 'ultimaLeituraEm' | 'autorizacaoExpiraEm' | 'pausada'>, hoje: string): EstadoConexao {
  if (c.pausada) return 'pausada'
  if (c.autorizacaoExpiraEm && diaLocal(c.autorizacaoExpiraEm) < hoje) return 'vencida'
  if (c.status && PRECISA_DA_PESSOA.has(c.status)) return 'reconectar'
  if (!c.ultimaLeituraEm) return 'carregando'
  return 'pronto'
}

// comConsentimento: ids das conexões com consentimento vigente. Se não vier, a tela não mostra o consentimento.
export function montarConexoes(brutas: ConexaoBruta[], hoje: string, daVercel: string[] = [], comConsentimento?: string[]): ConexaoParaTela[] {
  return brutas.map((c) => {
    const estado = estadoDaConexao(c, hoje)
    const texto =
      estado === 'pausada' ? 'Leitura pausada: você retirou a autorização. Os dados já lidos continuam.'
      : estado === 'carregando' ? 'Carregando os dados… pode levar alguns minutos. Você pode fechar a tela.'
      : estado === 'reconectar' ? 'Precisa reconectar no Meu Pluggy.'
      : estado === 'vencida' ? 'A autorização venceu. Reconecte no Meu Pluggy.'
      : `Pronto · atualizado ${formatarAtualizacao(c.ultimaLeituraEm as string, hoje)}`
    const podeRemover = !c.ultimaLeituraEm && c.contas.length === 0 && !daVercel.includes(c.itemId)
    const base = { id: c.id, titulo: c.contas.length > 0 ? c.contas.join(', ') : c.apelido, estado, texto, podeRemover }
    if (comConsentimento === undefined) return base
    const consentimento: EstadoDoConsentimento = c.pausada ? 'retirado' : comConsentimento.includes(c.id) ? 'registrado' : 'ausente'
    return { ...base, consentimento }
  })
}
