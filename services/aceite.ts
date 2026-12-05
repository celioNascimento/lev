import { ERRO_SEM_MARCAR, marcouAceite, type OrigemDoAceite, type TipoDeConsentimento } from '@/lib/legal/aceite'
import type { ContextoGestao } from './familia-gestao'
import type { RespostaAcao } from './personalizacao'

// Aceite dos Termos de Uso e da Política de Privacidade (LGPD, PR 2a).
// O adulto aceita por si. O filho (menor) não aceita: quem aceita é o adulto responsável, que fica registrado junto com a versão e a data.
// Fala com o banco só pela interface AceiteRepo.

export type FilhoSemAceite = { userId: string; nome: string | null }

export type NovoAceite = { userId: string; tipo: TipoDeConsentimento; versao: string; origem: OrigemDoAceite; responsavelId?: string }

export interface AceiteRepo {
  // A família da pessoa, o papel e se ela pode gerir (lido com o login dela, RLS). Nulo = sem família.
  contexto(): Promise<ContextoGestao | null>
  // Filhos da família que ainda não têm a versão atual aceita.
  filhosSemAceite(casaId: string, versao: string): Promise<FilhoSemAceite[]>
  // Grava a prova na tabela. Repetir o mesmo aceite não duplica nem dá erro.
  registrar(a: NovoAceite): Promise<void>
  // Grava na conta a versão aceita (atalho para o proxy). Só depois de `registrar`.
  marcar(userId: string, versao: string): Promise<void>
}

export type SituacaoDoAceite = { papel: 'adulto' | 'filho'; podeAceitarPelosFilhos: boolean; filhosPendentes: FilhoSemAceite[] }

// O que a tela de aceite mostra. Sem família = pessoa sozinha (aceita só por si).
export async function lerSituacaoDoAceite(r: AceiteRepo, versao: string): Promise<SituacaoDoAceite> {
  const ctx = await r.contexto()
  if (ctx?.papel === 'filho') return { papel: 'filho', podeAceitarPelosFilhos: false, filhosPendentes: [] }
  const podeAceitarPelosFilhos = ctx?.papel === 'adulto' && ctx.podeGerir
  const filhosPendentes = podeAceitarPelosFilhos && ctx ? await r.filhosSemAceite(ctx.casaId, versao) : []
  return { papel: 'adulto', podeAceitarPelosFilhos, filhosPendentes }
}

export async function aceitarTextos(r: AceiteRepo, usuarioId: string, e: { aceito: unknown; pelosFilhos: unknown }, versao: string): Promise<RespostaAcao> {
  if (!marcouAceite(e.aceito)) return { ok: false, erro: ERRO_SEM_MARCAR }
  const ctx = await r.contexto()
  if (ctx?.papel === 'filho') return { ok: false, erro: 'Quem aceita por você é o seu responsável. Peça a um adulto da família para abrir o Levia.' }
  if (ctx?.papel === 'quadro') return { ok: false, erro: 'Este acesso não precisa aceitar os textos.' }

  try {
    // Filhos primeiro: se algo falhar, o adulto continua na tela de aceite e tenta de novo (repetir é seguro).
    if (marcouAceite(e.pelosFilhos) && ctx?.papel === 'adulto' && ctx.podeGerir) {
      for (const f of await r.filhosSemAceite(ctx.casaId, versao)) {
        await r.registrar({ userId: f.userId, tipo: 'responsavel_menor', versao, origem: 'renovacao_do_responsavel', responsavelId: usuarioId })
        await r.marcar(f.userId, versao)
      }
    }
    await r.registrar({ userId: usuarioId, tipo: 'termos_privacidade', versao, origem: 'tela_de_aceite' })
    await r.marcar(usuarioId, versao)
    return { ok: true }
  } catch (erro) {
    console.error('falha ao registrar o aceite:', erro instanceof Error ? erro.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível registrar agora. Tente de novo em instantes.' }
  }
}
