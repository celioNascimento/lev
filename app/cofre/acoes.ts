// A porta de entrada das ações do cofre usada pelas telas (mesmo molde de app/contas/acoes.ts). O espaço do item (Meu ou Família) é decidido
// no navegador, ANTES de cifrar (a chave e a AAD dependem da casa); por isso criar item aparece como `criandoEm` no hook (que pergunta
// "Em qual espaço?" em "Tudo") e aqui passam direto as ações que já sabem a casa. A conferência de "Tudo" (só ver e criar) fica no hook,
// com `editando`. O servidor confere de novo a casa e a chave da família em toda gravação.
import * as servidor from './acoes-servidor'

export const criarCofreAcao = servidor.criarCofreAcao
export const trocarEnvelopesAcao = servidor.trocarEnvelopesAcao
export const salvarItemCofreAcao = servidor.salvarItemCofreAcao
export const apagarItemCofreAcao = servidor.apagarItemCofreAcao
export const restaurarItemCofreAcao = servidor.restaurarItemCofreAcao
export const excluirItemCofreAcao = servidor.excluirItemCofreAcao
export const esvaziarLixeiraCofreAcao = servidor.esvaziarLixeiraCofreAcao
export const ativarFamiliaCofreAcao = servidor.ativarFamiliaCofreAcao
export const liberarMembroCofreAcao = servidor.liberarMembroCofreAcao
export const dispensarAvisoCofreAcao = servidor.dispensarAvisoCofreAcao
