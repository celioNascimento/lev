import type { PapelQuadro } from '@/lib/quadro/compras'

// Regras puras da gestão da família: quem pode mexer em quem e como o registro é escrito na tela.

// dormente: filho cadastrado pelos pais que ainda não recebeu acesso (o login existe, bloqueado).
export type MembroGestao = { userId: string; nome: string | null; papel: PapelQuadro; podeGerir: boolean; dormente?: boolean }

export const nomeDaPessoa = (m: Pick<MembroGestao, 'nome'> | undefined): string => m?.nome?.trim() || 'Alguém da família'

export const ROTULO_DO_PAPEL: Record<PapelQuadro, string> = { adulto: 'Adulto', filho: 'Filho', quadro: 'Tablet' }

const gestores = (membros: MembroGestao[]) => membros.filter((m) => m.papel === 'adulto' && m.podeGerir)

// Ninguém remove a si mesmo (para sair, outro adulto autorizado remove) e a família nunca fica sem adulto autorizado.
export function podeRemover(eu: string, alvo: MembroGestao, membros: MembroGestao[]): boolean {
  if (alvo.userId === eu) return false
  if (alvo.podeGerir && gestores(membros).length <= 1) return false
  return true
}

// Só filho passa a adulto (quando cresce). Adulto não volta a filho e o tablet não muda de papel.
// O filho sem acesso (dormente) primeiro recebe o acesso.
export const podeMudarParaAdulto = (alvo: MembroGestao): boolean => alvo.papel === 'filho' && alvo.dormente !== true

// Só adulto recebe a permissão. Ninguém mexe na própria permissão (evita se tirar por engano ou se dar sozinho).
export function podeMudarPermissao(eu: string, alvo: MembroGestao): boolean {
  return alvo.papel === 'adulto' && alvo.userId !== eu
}

export type EntradaDoRegistro = { id: string; atorId: string | null; alvoNome: string | null; acao: string; detalhe: string | null; criadoEm: string }

const VERBO: Record<string, string> = {
  removeu_membro: 'tirou da família',
  mudou_papel: 'passou a adulto',
  deu_permissao: 'deu a permissão de gerir a família a',
  tirou_permissao: 'tirou a permissão de gerir a família de',
  criou_convite: 'criou um convite',
  revogou_convite: 'cancelou o convite',
  aceitou_convite: 'entrou pelo convite:',
  cadastrou_filho: 'cadastrou o filho',
  cadastrou_filho_dormente: 'cadastrou, sem acesso ainda, o filho',
  deu_acesso_ao_filho: 'deu acesso ao filho',
  redefiniu_acesso: 'redefiniu a senha e o 2º fator de',
  pareou_tablet: 'pareou o tablet',
  desligou_tablet: 'desligou o tablet',
}

// "Ana tirou a permissão de gerir a família de Léo". Ator removido da conta aparece como "Alguém".
export function fraseDoRegistro(e: EntradaDoRegistro, nomeDoAtor: string | null): string {
  const quem = nomeDoAtor?.trim() || 'Alguém'
  const verbo = VERBO[e.acao] ?? 'fez uma mudança'
  const alvo = e.alvoNome?.trim()
  return alvo ? `${quem} ${verbo} ${alvo}` : `${quem} ${verbo}`
}
