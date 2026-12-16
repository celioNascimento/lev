// Regras puras de "Excluir minha conta" (LGPD art. 18, VI; PR 4). Sem React e sem banco.
//
// Fluxo: a pessoa pede, a conta fica SUSPENSA por 30 dias (dá para desistir) e, passado o prazo, o servidor apaga tudo de uma vez
// (função `excluir_conta_executar`). Durante a carência o proxy só deixa abrir a tela de exclusão (para cancelar), os textos legais
// e "Meus dados" (para baixar a cópia antes do fim).

export const DIAS_DE_CARENCIA = 30
export const PALAVRA_DE_CONFIRMACAO = 'EXCLUIR'
// Marca na conta (app_metadata, só a chave de serviço grava) com a data do fim da carência. É um atalho para o proxy; a tabela
// `exclusoes_conta` é a fonte da verdade.
export const MARCA_DA_EXCLUSAO = 'exclusao_agendada_em'

type AppMetadata = Record<string, unknown> | null | undefined

export const exclusaoAgendada = (appMetadata: AppMetadata): boolean => typeof appMetadata?.[MARCA_DA_EXCLUSAO] === 'string'

const DIA_MS = 24 * 60 * 60 * 1000

export const dataDaExecucao = (agora: Date, dias: number = DIAS_DE_CARENCIA): Date => new Date(agora.getTime() + dias * DIA_MS)

// Dias que faltam (arredonda para cima: no último dia ainda é 1). Nunca negativo.
export function diasRestantes(executarEm: string | Date, agora: Date): number {
  const fim = typeof executarEm === 'string' ? new Date(executarEm) : executarEm
  if (Number.isNaN(fim.getTime())) return 0
  return Math.max(0, Math.ceil((fim.getTime() - agora.getTime()) / DIA_MS))
}

// dormente: filho cadastrado que ainda não recebeu acesso (login bloqueado). Ele nunca herda a Família.
export type MembroDaFamilia = { userId: string; papel: 'adulto' | 'filho' | 'quadro'; criadoEm: string; nome: string | null; dormente?: boolean }

export type DestinoDaFamilia =
  | { tipo: 'sem_familia' }
  | { tipo: 'familia_segue' }
  | { tipo: 'passa_ao_filho'; herdeiroId: string; herdeiroNome: string | null }
  // filhosSemAcesso: quantos filhos dormentes saem junto, com a ficha deles.
  | { tipo: 'familia_apagada'; filhosSemAcesso: number }

// O que acontece com a Família quando esta pessoa sai. Mesma regra da função do banco: com outros adultos, a Família segue;
// sendo o último adulto, passa ao filho cadastrado há mais tempo (o Levia não guarda idade, então a ordem de cadastro é o que existe);
// sem filho COM acesso, a Família é apagada (filho sem acesso, o dormente, não herda: ninguém entraria na conta dele).
export function destinoDaFamilia(usuarioId: string, membros: MembroDaFamilia[]): DestinoDaFamilia {
  if (!membros.some((m) => m.userId === usuarioId)) return { tipo: 'sem_familia' }
  if (membros.some((m) => m.papel === 'adulto' && m.userId !== usuarioId)) return { tipo: 'familia_segue' }
  const filhos = membros
    .filter((m) => m.papel === 'filho' && m.dormente !== true)
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.userId.localeCompare(b.userId))
  const herdeiro = filhos[0]
  if (!herdeiro) return { tipo: 'familia_apagada', filhosSemAcesso: membros.filter((m) => m.papel === 'filho' && m.dormente === true).length }
  return { tipo: 'passa_ao_filho', herdeiroId: herdeiro.userId, herdeiroNome: herdeiro.nome }
}

export const confirmouExclusao = (texto: unknown): boolean => typeof texto === 'string' && texto.trim().toUpperCase() === PALAVRA_DE_CONFIRMACAO

export const ERRO_EXCLUSAO_SEM_CONFIRMAR = `Para continuar, digite ${PALAVRA_DE_CONFIRMACAO} e marque que entendeu.`
export const ERRO_EXCLUSAO_SO_ADULTO = 'Só um adulto pode pedir a exclusão da conta. Peça a um adulto da sua família.'
export const ERRO_EXCLUSAO_JA_PEDIDA = 'A exclusão já foi pedida. Você pode cancelá-la nesta tela.'
export const ERRO_EXCLUSAO_SEM_PEDIDO = 'Não há pedido de exclusão para cancelar.'
export const ERRO_EXCLUSAO_SESSAO = 'Sua sessão expirou. Entre de novo.'

export const TEXTO_EXCLUSAO = {
  carencia: `Sua conta fica suspensa por ${DIAS_DE_CARENCIA} dias. Nesse prazo você pode desistir, e nada é apagado. Depois, a exclusão é definitiva.`,
  apagado: 'Será apagado: seu login, seu espaço Meu (contas, lançamentos, projetos, veículos e o resto) e as conexões de banco do Meu.',
  cofre: 'No cofre da Família saem os itens que você criou. Se, sem você, ninguém mais tiver a chave do cofre, todos os itens saem.',
  anonimizado: 'O que você fez na Família continua lá, sem o seu nome (Ex-membro).',
  guardado: 'Fica guardado, sem identificar você, só o registro de que a conta foi excluída e dos aceites, como prova.',
  pluggy: 'As conexões de banco do Meu também são removidas no Pluggy.',
} as const
