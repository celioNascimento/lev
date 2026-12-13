import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { RespostaAcao } from './personalizacao'

// As chaves do cartão "Avisos no celular" (docs/passagem-avisos-compromissos.md). Valem por PESSOA (todos os celulares dela).
// Sem linha guardada = tudo ligado. Sem banco e sem rede aqui: tudo entra por interface, para testar.

export type ChaveDeAviso = keyof PreferenciasDeAviso

export const CHAVES_DE_AVISO: readonly ChaveDeAviso[] = ['contas', 'compromissos', 'casa', 'cartao', 'resumo', 'valores']

export interface AvisosPreferenciasRepo {
  // Só a linha da própria pessoa (RLS). Nulo = sem linha guardada.
  ler(userId: string): Promise<PreferenciasDeAviso | null>
  // Grava SÓ a chave pedida; as outras ficam como estavam (ou no padrão, se a linha ainda não existe).
  gravar(userId: string, chave: ChaveDeAviso, valor: boolean): Promise<void>
}

// Quais chaves a pessoa vê: o filho não vê dinheiro, então não vê "Contas" nem "Mostrar valores"; o tablet (só leitura) não recebe aviso.
export function chavesDoPapel(papel: PapelQuadro): ChaveDeAviso[] {
  if (papel === 'quadro') return []
  if (papel === 'filho') return ['compromissos', 'casa', 'resumo']
  return [...CHAVES_DE_AVISO]
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const FALHA: RespostaAcao = { ok: false, erro: 'Não consegui salvar agora. Tente de novo em instantes.' }

// Se a leitura falha, mostra o padrão (tudo ligado): é o que o envio também assume sem linha.
export async function lerPreferenciasDeAviso(repo: AvisosPreferenciasRepo, userId: string): Promise<PreferenciasDeAviso> {
  try {
    return (await repo.ler(userId)) ?? { ...PREFERENCIAS_PADRAO }
  } catch (e) {
    console.error('Falha ao ler as preferências de aviso:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ...PREFERENCIAS_PADRAO }
  }
}

// `entrada` vem do navegador: confere tudo de novo. Só a própria pessoa (o userId vem da sessão, nunca da entrada).
export async function salvarPreferenciaDeAviso(repo: AvisosPreferenciasRepo, userId: string, papel: PapelQuadro, entrada: unknown): Promise<RespostaAcao> {
  if (!userId) return NAO_AUTORIZADO
  const e = entrada as { chave?: unknown; valor?: unknown } | null
  const chave = CHAVES_DE_AVISO.find((c) => c === e?.chave)
  if (!chave || typeof e?.valor !== 'boolean') return { ok: false, erro: 'Essa opção de aviso não existe.' }
  if (!chavesDoPapel(papel).includes(chave)) return { ok: false, erro: 'Essa opção de aviso não é para o seu perfil.' }
  try {
    await repo.gravar(userId, chave, e.valor)
    return { ok: true }
  } catch (err) {
    console.error('Falha ao salvar a preferência de aviso:', err instanceof Error ? err.message : 'erro desconhecido')
    return FALHA
  }
}
