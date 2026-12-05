import { marcouAceite } from '@/lib/legal/aceite'
import { ERRO_OPEN_FINANCE_SEM_MARCAR } from '@/lib/legal/open-finance'
import { extrairItemId, itemIdValido } from '@/lib/pluggy-config'
import type { DadosConexao, ResultadoRemocao } from './banco-repo'
import type { RespostaAcao } from './personalizacao'
import { ErroPluggy } from './pluggy/cliente'
import type { ItemPluggy } from './pluggy/tipos'

// Conexão guardada à mão: a pessoa cola o Item ID do Meu Pluggy e o Levia confere no Pluggy antes de guardar.
// Remover só vale para conexão que nunca carregou nada. Nada aqui apaga dado bancário já lido.

export type ItemManualDeps = {
  // Confere login, casa e segundo fator (RLS). Nulo = sem acesso.
  obterCasaId(): Promise<string | null>
  buscarItem(itemId: string): Promise<ItemPluggy>
  salvarConexao(casaId: string, dados: DadosConexao): Promise<{ id: string; leituraAnterior?: string | null }>
  // Grava o consentimento do Open Finance desta pessoa para a conexão (e tira a pausa da leitura, se havia).
  registrarConsentimento(conexaoId: string): Promise<void>
  removerSeNuncaCarregou(casaId: string, conexaoId: string, protegidos: string[]): Promise<ResultadoRemocao>
  // Conexões que vêm das variáveis da Vercel (não saem por aqui).
  itemIdsDaVercel(): string[]
}

const NAO_AUTORIZADO = 'Não foi possível confirmar o seu acesso. Entre de novo.'

export async function guardarItemId(d: ItemManualDeps, e: { itemId: unknown; aceite?: unknown }): Promise<RespostaAcao> {
  try {
    const itemId = typeof e.itemId === 'string' ? extrairItemId(e.itemId) : e.itemId
    if (!itemIdValido(itemId)) return { ok: false, erro: 'Esse Item ID não parece certo. Ele tem letras, números e traços, como e062ab2b-9006-45e8-b689-defabba53647.' }
    if (!marcouAceite(e.aceite)) return { ok: false, erro: ERRO_OPEN_FINANCE_SEM_MARCAR }
    const casaId = await d.obterCasaId()
    if (!casaId) return { ok: false, erro: NAO_AUTORIZADO }

    let item: ItemPluggy
    try {
      item = await d.buscarItem(itemId)
    } catch (e) {
      // 404/400 = o Pluggy não conhece esse id nesta aplicação; o resto é falha de comunicação.
      if (e instanceof ErroPluggy && (e.status === 404 || e.status === 400)) {
        return { ok: false, erro: 'Não encontrei esse Item ID no Pluggy. Confira se copiou inteiro.' }
      }
      return { ok: false, erro: 'Não consegui falar com o Pluggy agora. Tente de novo em instantes.' }
    }

    const salva = await d.salvarConexao(casaId, {
      pluggyItemId: itemId,
      apelido: item.connector?.name?.trim() || 'Meu Pluggy',
      status: item.status ?? null,
      autorizacaoExpiraEm: item.consentExpiresAt ?? null,
    })
    try {
      await d.registrarConsentimento(salva.id)
    } catch (erro) {
      console.error('falha ao registrar o consentimento do banco:', erro instanceof Error ? erro.message : 'erro desconhecido')
      // Conexão nova sem consentimento registrado não fica: some antes de qualquer leitura. Conexão que já existia fica como estava.
      if (salva.leituraAnterior === null || salva.leituraAnterior === undefined) await d.removerSeNuncaCarregou(casaId, salva.id, d.itemIdsDaVercel()).catch(() => 'nao_encontrada' as const)
      return { ok: false, erro: 'Não foi possível registrar a sua autorização agora. Tente de novo em instantes.' }
    }
    return { ok: true }
  } catch (erro) {
    console.error('falha ao guardar o Item ID:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível guardar agora. Tente de novo em instantes.' }
  }
}

export async function removerConexaoVazia(d: ItemManualDeps, e: { conexaoId: unknown }): Promise<RespostaAcao> {
  try {
    if (typeof e.conexaoId !== 'string' || !/^[0-9a-f-]{36}$/i.test(e.conexaoId)) return { ok: false, erro: 'Conexão não encontrada.' }
    const casaId = await d.obterCasaId()
    if (!casaId) return { ok: false, erro: NAO_AUTORIZADO }
    const r = await d.removerSeNuncaCarregou(casaId, e.conexaoId, d.itemIdsDaVercel())
    if (r === 'removida') return { ok: true }
    if (r === 'nao_encontrada') return { ok: false, erro: 'Conexão não encontrada.' }
    if (r === 'protegida') return { ok: false, erro: 'Essa conexão vem das configurações do Levia e não pode ser removida aqui.' }
    return { ok: false, erro: 'Essa conexão já carregou dados e não pode ser removida por aqui.' }
  } catch (erro) {
    console.error('falha ao remover a conexão:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível remover agora. Tente de novo em instantes.' }
  }
}
