import { VERSAO_DOCUMENTOS } from './versoes'

// Regras puras do aceite dos Termos de Uso e da Política de Privacidade (LGPD, PR 2a).
//
// A prova do aceite fica na tabela `consentimentos` (quem, qual versão, quando). Para o proxy decidir sem ir ao banco a cada tela,
// o servidor também grava na conta (app_metadata, que só a chave de serviço altera) a versão aceita. Esta marca é só um atalho:
// a tabela é a fonte da verdade, e a marca só é gravada DEPOIS de a linha da tabela existir.

export const MARCA_DO_ACEITE = 'aceite_versao'

export type TipoDeConsentimento = 'termos_privacidade' | 'responsavel_menor' | 'open_finance'
export type OrigemDoAceite = 'tela_de_aceite' | 'convite' | 'cadastro_filho' | 'renovacao_do_responsavel' | 'conexao_bancaria'

type AppMetadata = Record<string, unknown> | null | undefined

export const aceiteEmDia = (appMetadata: AppMetadata, versao: string = VERSAO_DOCUMENTOS): boolean => appMetadata?.[MARCA_DO_ACEITE] === versao

// O tablet (papel quadro) não aceita: não tem pessoa na frente. Todo o resto precisa ter a versão atual aceita.
export const precisaAceitar = (appMetadata: AppMetadata, tablet: boolean, versao: string = VERSAO_DOCUMENTOS): boolean => !tablet && !aceiteEmDia(appMetadata, versao)

export const ERRO_SEM_MARCAR = 'Marque que você leu e concorda para continuar.'
export const ERRO_RESPONSAVEL_SEM_MARCAR = 'Marque a confirmação de que você é o responsável por este filho e aceita os textos por ele.'
export const ERRO_CONVITE_SEM_MARCAR = 'Para entrar, marque que você leu e concorda com os Termos de Uso e a Política de Privacidade.'

// Só o valor booleano true vale (o que vem do navegador não é confiável).
export const marcouAceite = (v: unknown): boolean => v === true
