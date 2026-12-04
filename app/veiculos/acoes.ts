// As ações do servidor, na porta de entrada que as telas usam. Aqui o navegador confere o espaço antes de chamar:
// em "Tudo", criar algo novo pergunta "Em qual espaço?" e alterar/apagar pede para escolher Meu ou Família.
// O servidor confere tudo de novo (nunca grava em "Tudo"): isto só poupa a ida e dá a mensagem certa.
import { criando, editando } from '@/lib/espaco/com-espaco'
import * as servidor from './acoes-servidor'

export const criarVeiculoAcao = criando(servidor.criarVeiculoAcao)
export const atualizarVeiculoAcao = editando(servidor.atualizarVeiculoAcao)
export const arquivarVeiculoAcao = editando(servidor.arquivarVeiculoAcao)
export const apagarVeiculoAcao = editando(servidor.apagarVeiculoAcao)
