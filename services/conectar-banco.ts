import { ehMeuPluggy, itemIdValido } from '@/lib/pluggy-connect'
import type { DadosConexao } from './banco-repo'
import type { RespostaAcao } from './personalizacao'
import type { ItemPluggy } from './pluggy/tipos'

// "Conectar banco" pelo app: pede o token curto ao Pluggy (para o widget abrir) e, quando o widget
// termina, confere a conexão no Pluggy e guarda o id. Nunca devolve segredos: só o token curto.
// Nada aqui apaga ou altera dados bancários.

export type ConectarBancoDeps = {
  // Confere login, casa e segundo fator (RLS). Nulo = sem acesso.
  obterCasaId(): Promise<string | null>
  criarToken(): Promise<string>
  buscarItem(itemId: string): Promise<ItemPluggy>
  salvarConexao(casaId: string, dados: DadosConexao): Promise<unknown>
}

export type RespostaToken = { ok: true; token: string } | { ok: false; erro: string }

const NAO_AUTORIZADO = 'Não foi possível confirmar o seu acesso. Entre de novo.'
const FALHA_GERAL = 'Não foi possível falar com o Pluggy agora. Tente de novo em instantes.'

export async function pedirTokenConexao(d: ConectarBancoDeps): Promise<RespostaToken> {
  try {
    if (!(await d.obterCasaId())) return { ok: false, erro: NAO_AUTORIZADO }
    return { ok: true, token: await d.criarToken() }
  } catch (e) {
    console.error('falha ao pedir o token de conexão:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: FALHA_GERAL }
  }
}

// O id vem do navegador, então NÃO é confiável: confere no Pluggy (com a chave do servidor) que o item
// existe nesta aplicação e é do Meu Pluggy antes de guardar.
export async function guardarConexao(d: ConectarBancoDeps, e: { itemId: unknown }): Promise<RespostaAcao> {
  try {
    if (!itemIdValido(e.itemId)) return { ok: false, erro: 'Conexão não encontrada.' }
    const casaId = await d.obterCasaId()
    if (!casaId) return { ok: false, erro: NAO_AUTORIZADO }

    let item: ItemPluggy
    try {
      item = await d.buscarItem(e.itemId)
    } catch {
      return { ok: false, erro: 'Não consegui confirmar essa conexão no Pluggy. Tente de novo.' }
    }
    if (!ehMeuPluggy(item)) return { ok: false, erro: 'O Lev só conecta bancos pelo Meu Pluggy.' }

    await d.salvarConexao(casaId, {
      pluggyItemId: e.itemId,
      apelido: item.connector?.name?.trim() || 'Meu Pluggy',
      status: item.status ?? null,
      autorizacaoExpiraEm: item.consentExpiresAt ?? null,
    })
    return { ok: true }
  } catch (erro) {
    console.error('falha ao guardar a conexão:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível guardar a conexão agora. Tente de novo em instantes.' }
  }
}
