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

// Dinheiro: marcar compras das Contas como do veículo, lançar gasto à mão e completar abastecimento (o veículo já existe, de um espaço só).
export const marcarCompraVeiculoAcao = editando(servidor.marcarCompraVeiculoAcao)
export const desmarcarCompraVeiculoAcao = editando(servidor.desmarcarCompraVeiculoAcao)
export const lancarGastoVeiculoAcao = editando(servidor.lancarGastoVeiculoAcao)
export const completarAbastecimentoAcao = editando(servidor.completarAbastecimentoAcao)

// Manutenção: itens e serviços pertencem a um veículo que já existe (de um espaço só).
export const criarPlanosAcao = editando(servidor.criarPlanosAcao)
export const atualizarPlanoAcao = editando(servidor.atualizarPlanoAcao)
export const apagarPlanoAcao = editando(servidor.apagarPlanoAcao)
export const registrarServicoAcao = editando(servidor.registrarServicoAcao)
export const apagarServicoAcao = editando(servidor.apagarServicoAcao)

// Vencimentos: os do veículo seguem o espaço dele; a CNH é só da pessoa (a ação confere que é o espaço Meu, então não passa por `editando`).
export const adicionarVencimentoAcao = editando(servidor.adicionarVencimentoAcao)
export const adicionarCnhAcao = servidor.adicionarCnhAcao
export const renovarVencimentoAcao = editando(servidor.renovarVencimentoAcao)
export const corrigirVencimentoAcao = editando(servidor.corrigirVencimentoAcao)
export const apagarVencimentoAcao = editando(servidor.apagarVencimentoAcao)
export const criarContaDoVencimentoAcao = editando(servidor.criarContaDoVencimentoAcao)
export const encerrarContasDoVeiculoAcao = editando(servidor.encerrarContasDoVeiculoAcao)
