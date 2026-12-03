// As ações do servidor, na porta de entrada que as telas usam. Aqui o navegador confere o espaço antes de chamar:
// em "Tudo", criar algo novo pergunta "Em qual espaço?" e alterar/apagar pede para escolher Meu ou Família.
// O servidor confere tudo de novo (nunca grava em "Tudo"): isto só poupa a ida e dá a mensagem certa.
import { criando, editando } from '@/lib/espaco/com-espaco'
import * as servidor from './acoes-servidor'

export const corrigirCategoriaAcao = editando(servidor.corrigirCategoriaAcao)
export const corrigirCategoriaRendaAcao = editando(servidor.corrigirCategoriaRendaAcao)
export const dividirLancamentoAcao = editando(servidor.dividirLancamentoAcao)
export const lerDivisaoAcao = servidor.lerDivisaoAcao
export const desfazerDivisaoAcao = editando(servidor.desfazerDivisaoAcao)
export const contarSemelhantesAcao = servidor.contarSemelhantesAcao
export const salvarRendaAcao = editando(servidor.salvarRendaAcao)
export const salvarOrcamentoAcao = editando(servidor.salvarOrcamentoAcao)
export const removerOrcamentoAcao = editando(servidor.removerOrcamentoAcao)
export const salvarConfigCartaoAcao = editando(servidor.salvarConfigCartaoAcao)
export const salvarConfigCartaoContaAcao = editando(servidor.salvarConfigCartaoContaAcao)
export const criarCategoriaAcao = criando(servidor.criarCategoriaAcao)
export const renomearCategoriaAcao = editando(servidor.renomearCategoriaAcao)
export const apagarCategoriaAcao = editando(servidor.apagarCategoriaAcao)
export const criarCategoriaRendaAcao = criando(servidor.criarCategoriaRendaAcao)
export const renomearCategoriaRendaAcao = editando(servidor.renomearCategoriaRendaAcao)
export const apagarCategoriaRendaAcao = editando(servidor.apagarCategoriaRendaAcao)
export const salvarApelidoBancoAcao = editando(servidor.salvarApelidoBancoAcao)
export const salvarNotaAcao = editando(servidor.salvarNotaAcao)
export const criarContaManualAcao = criando(servidor.criarContaManualAcao)
export const apagarContaManualAcao = editando(servidor.apagarContaManualAcao)
export const criarLancamentoAcao = editando(servidor.criarLancamentoAcao)
export const atualizarLancamentoAcao = editando(servidor.atualizarLancamentoAcao)
export const apagarLancamentoAcao = editando(servidor.apagarLancamentoAcao)
export const marcarSaqueAcao = editando(servidor.marcarSaqueAcao)
export const marcarPessoaDaCasaAcao = editando(servidor.marcarPessoaDaCasaAcao)
export const desfazerInternaAcao = editando(servidor.desfazerInternaAcao)
export const marcarRendaAcao = editando(servidor.marcarRendaAcao)
export const desmarcarRendaAcao = editando(servidor.desmarcarRendaAcao)
export const escolherMesFaturaAcao = editando(servidor.escolherMesFaturaAcao)
export const salvarFaturaMesAcao = editando(servidor.salvarFaturaMesAcao)
export const apagarFaturaMesAcao = editando(servidor.apagarFaturaMesAcao)
export const marcarFaturaPagaAcao = editando(servidor.marcarFaturaPagaAcao)
export const desmarcarFaturaPagaAcao = editando(servidor.desmarcarFaturaPagaAcao)
export const confirmarFaturaAcao = editando(servidor.confirmarFaturaAcao)
export const colocarCompraNaFaturaAcao = editando(servidor.colocarCompraNaFaturaAcao)
export const voltarCompraAoPadraoAcao = editando(servidor.voltarCompraAoPadraoAcao)
export const definirCategoriaInvestimentoAcao = editando(servidor.definirCategoriaInvestimentoAcao)
export const tirarCategoriaInvestimentoAcao = editando(servidor.tirarCategoriaInvestimentoAcao)
export const salvarOrcamentosAcao = editando(servidor.salvarOrcamentosAcao)
export const removerOrcamentoSubAcao = editando(servidor.removerOrcamentoSubAcao)
export const criarTagAcao = criando(servidor.criarTagAcao)
export const atualizarTagAcao = editando(servidor.atualizarTagAcao)
export const apagarTagAcao = editando(servidor.apagarTagAcao)
export const marcarComTagAcao = editando(servidor.marcarComTagAcao)
export const tirarDaTagAcao = editando(servidor.tirarDaTagAcao)
export const atualizarAgoraAcao = servidor.atualizarAgoraAcao
export const guardarItemIdAcao = criando(servidor.guardarItemIdAcao)
export const removerConexaoAcao = editando(servidor.removerConexaoAcao)
export const previaMoverContaAcao = servidor.previaMoverContaAcao
export const moverContaAcao = servidor.moverContaAcao
export const previaMoverInvestimentoAcao = servidor.previaMoverInvestimentoAcao
export const moverInvestimentoAcao = servidor.moverInvestimentoAcao
