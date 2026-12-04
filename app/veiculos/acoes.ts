// As ações do servidor, na porta de entrada que as telas usam. Aqui o navegador confere o espaço antes de chamar:
// em "Tudo", criar algo novo pergunta "Em qual espaço?" e alterar/apagar pede para escolher Meu ou Família.
// O servidor confere tudo de novo (nunca grava em "Tudo"): isto só poupa a ida e dá a mensagem certa.
import { criando, editando } from '@/lib/espaco/com-espaco'
import * as servidor from './acoes-servidor'

export const criarVeiculoAcao = criando(servidor.criarVeiculoAcao)
export const atualizarVeiculoAcao = editando(servidor.atualizarVeiculoAcao)
export const arquivarVeiculoAcao = editando(servidor.arquivarVeiculoAcao)
export const apagarVeiculoAcao = editando(servidor.apagarVeiculoAcao)

// Km e abastecimento pertencem a um veículo que já existe (de um espaço só): em "Tudo" não dá para saber onde gravar, então pede Meu ou Família.
export const registrarAbastecimentoAcao = editando(servidor.registrarAbastecimentoAcao)
export const atualizarAbastecimentoAcao = editando(servidor.atualizarAbastecimentoAcao)
export const apagarAbastecimentoAcao = editando(servidor.apagarAbastecimentoAcao)
export const registrarKmAcao = editando(servidor.registrarKmAcao)
export const apagarLeituraKmAcao = editando(servidor.apagarLeituraKmAcao)
