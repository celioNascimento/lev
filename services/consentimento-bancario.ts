import { marcouAceite } from '@/lib/legal/aceite'
import { ERRO_OPEN_FINANCE_SEM_MARCAR } from '@/lib/legal/open-finance'
import type { RespostaAcao } from './personalizacao'

// Consentimento do Open Finance por conexão bancária (LGPD, PR 2b): registrar (e voltar a ler) e retirar (pausa a leitura).
// Retirar NÃO apaga os dados já lidos: isso é decisão da exclusão da conta (PR 4). Fala com o banco só pela interface abaixo.

export interface ConsentimentoBancarioDeps {
  // Confere login, casa e segundo fator (RLS). Nulo = sem acesso.
  obterCasaId(): Promise<string | null>
  // A conexão é desta casa?
  conexaoDaCasa(casaId: string, conexaoId: string): Promise<boolean>
  // Grava a prova do consentimento e tira a pausa da leitura, se houver.
  registrar(conexaoId: string): Promise<void>
  // Pausa a leitura e revoga o consentimento vigente da conexão (nesta ordem: primeiro para de ler).
  retirar(conexaoId: string, quando: Date): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const NAO_ENCONTRADA: RespostaAcao = { ok: false, erro: 'Conexão não encontrada.' }
const FALHA: RespostaAcao = { ok: false, erro: 'Não foi possível registrar agora. Tente de novo em instantes.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function conferir(d: ConsentimentoBancarioDeps, conexaoId: unknown): Promise<RespostaAcao | string> {
  if (typeof conexaoId !== 'string' || !ID.test(conexaoId)) return NAO_ENCONTRADA
  const casaId = await d.obterCasaId()
  if (!casaId) return NAO_AUTORIZADO
  return (await d.conexaoDaCasa(casaId, conexaoId)) ? conexaoId : NAO_ENCONTRADA
}

export async function registrarConsentimentoDaConexao(d: ConsentimentoBancarioDeps, e: { conexaoId: unknown; aceito: unknown }): Promise<RespostaAcao> {
  if (!marcouAceite(e.aceito)) return { ok: false, erro: ERRO_OPEN_FINANCE_SEM_MARCAR }
  try {
    const c = await conferir(d, e.conexaoId)
    if (typeof c !== 'string') return c
    await d.registrar(c)
    return { ok: true }
  } catch (erro) {
    console.error('falha ao registrar o consentimento do banco:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return FALHA
  }
}

export async function retirarConsentimentoDaConexao(d: ConsentimentoBancarioDeps, e: { conexaoId: unknown }, agora: Date): Promise<RespostaAcao> {
  try {
    const c = await conferir(d, e.conexaoId)
    if (typeof c !== 'string') return c
    await d.retirar(c, agora)
    return { ok: true }
  } catch (erro) {
    console.error('falha ao retirar o consentimento do banco:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível retirar agora. Tente de novo em instantes.' }
  }
}
