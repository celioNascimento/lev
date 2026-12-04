// A porta de entrada das ações do cofre usada pelas telas (mesmo molde de app/contas/acoes.ts). No PR 1 o cofre é só o "Meu cofre":
// não depende do seletor de espaço, então as ações passam direto. No PR 2 (Família) é aqui que entram `criando`/`editando`.
import * as servidor from './acoes-servidor'

export const criarCofreAcao = servidor.criarCofreAcao
export const trocarEnvelopesAcao = servidor.trocarEnvelopesAcao
export const salvarItemCofreAcao = servidor.salvarItemCofreAcao
export const apagarItemCofreAcao = servidor.apagarItemCofreAcao
export const restaurarItemCofreAcao = servidor.restaurarItemCofreAcao
export const excluirItemCofreAcao = servidor.excluirItemCofreAcao
export const esvaziarLixeiraCofreAcao = servidor.esvaziarLixeiraCofreAcao
