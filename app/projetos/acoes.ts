// As ações do servidor, na porta de entrada que as telas usam. Aqui o navegador confere o espaço antes de chamar:
// em "Tudo", criar algo novo pergunta "Em qual espaço?" e alterar/apagar pede para escolher Meu ou Família.
// O servidor confere tudo de novo (nunca grava em "Tudo"): isto só poupa a ida e dá a mensagem certa.
import { criando, editando } from '@/lib/espaco/com-espaco'
import * as servidor from './acoes-servidor'

export const criarProjetoAcao = criando(servidor.criarProjetoAcao)
export const atualizarProjetoAcao = editando(servidor.atualizarProjetoAcao)
export const apagarProjetoAcao = editando(servidor.apagarProjetoAcao)
export const criarItemProjetoAcao = editando(servidor.criarItemProjetoAcao)
export const apagarItemProjetoAcao = editando(servidor.apagarItemProjetoAcao)
export const salvarPrevistoAcao = editando(servidor.salvarPrevistoAcao)
export const removerPrevistoAcao = editando(servidor.removerPrevistoAcao)
export const adicionarLinksItemAcao = editando(servidor.adicionarLinksItemAcao)
export const escolherLinkItemAcao = editando(servidor.escolherLinkItemAcao)
export const apagarLinkItemAcao = editando(servidor.apagarLinkItemAcao)
export const salvarNotaMesAcao = editando(servidor.salvarNotaMesAcao)
export const marcarGastoProjetoAcao = editando(servidor.marcarGastoProjetoAcao)
export const desmarcarGastoProjetoAcao = editando(servidor.desmarcarGastoProjetoAcao)
// Mover de espaço não depende do espaço ativo (em "Tudo" também vale): o projeto já diz onde está.
export const previaMoverProjetoAcao = servidor.previaMoverProjetoAcao
export const moverProjetoAcao = servidor.moverProjetoAcao
