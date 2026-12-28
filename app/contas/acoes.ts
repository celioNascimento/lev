// As ações do servidor, na porta de entrada que as telas usam. Aqui o navegador confere o espaço antes de chamar:
// em "Tudo", criar algo novo pergunta "Em qual espaço?" e alterar/apagar pede para escolher Meu ou Família.
// Exceção: categorizar, dividir, ocultar por um tempo e anotar um lançamento que já existe vale em "Tudo" (sem `editando`), porque o
// lançamento já pertence a uma casa e o servidor grava nela. O resto o servidor confere de novo.
import { criando, editando } from '@/lib/espaco/com-espaco'
import * as servidor from './acoes-servidor'

export const corrigirCategoriaAcao = servidor.corrigirCategoriaAcao
export const corrigirCategoriaRendaAcao = servidor.corrigirCategoriaRendaAcao
export const dividirLancamentoAcao = servidor.dividirLancamentoAcao
export const lerDivisaoAcao = servidor.lerDivisaoAcao
export const desfazerDivisaoAcao = servidor.desfazerDivisaoAcao
export const ocultarLancamentoAcao = servidor.ocultarLancamentoAcao
export const mostrarLancamentoAcao = servidor.mostrarLancamentoAcao
export const lerOcultacaoAcao = servidor.lerOcultacaoAcao
export const abrirOcultacaoAcao = servidor.abrirOcultacaoAcao
export const salvarMeuNomeAcao = servidor.salvarMeuNomeAcao
export const salvarMinhaDataAcao = servidor.salvarMinhaDataAcao
export const registrarConsentimentoBancoAcao = servidor.registrarConsentimentoBancoAcao
export const retirarConsentimentoBancoAcao = servidor.retirarConsentimentoBancoAcao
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
export const salvarNotaAcao = servidor.salvarNotaAcao
// Juntar lançamento à mão com o do banco: vale em "Tudo" (o lançamento já pertence a uma casa; o banco confere o resto).
export const previaParAcao = servidor.previaParAcao
export const consolidarParAcao = servidor.consolidarParAcao
export const recusarParAcao = servidor.recusarParAcao
export const buscarParecidosAcao = servidor.buscarParecidosAcao
export const criarContaManualAcao = criando(servidor.criarContaManualAcao)
export const apagarContaManualAcao = editando(servidor.apagarContaManualAcao)
export const criarLancamentoAcao = editando(servidor.criarLancamentoAcao)
export const atualizarLancamentoAcao = editando(servidor.atualizarLancamentoAcao)
export const apagarLancamentoAcao = editando(servidor.apagarLancamentoAcao)
export const marcarSaqueAcao = editando(servidor.marcarSaqueAcao)
export const marcarPessoaDaCasaAcao = editando(servidor.marcarPessoaDaCasaAcao)
export const desfazerInternaAcao = editando(servidor.desfazerInternaAcao)
export const escolherMesFaturaAcao = editando(servidor.escolherMesFaturaAcao)
export const escolherMesGastoAcao = editando(servidor.escolherMesGastoAcao)
export const desfazerMesGastoAcao = editando(servidor.desfazerMesGastoAcao)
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
export const criarContaAPagarAcao = criando(servidor.criarContaAPagarAcao)
// Em "Tudo" pergunta "Em qual espaço?" (a conta nasce no espaço escolhido; o servidor confere se o lançamento é dele).
export const criarContaDaSaidaAcao = criando(servidor.criarContaDaSaidaAcao)
export const editarContaAPagarAcao = editando(servidor.editarContaAPagarAcao)
export const definirValorDoMesAcao = editando(servidor.definirValorDoMesAcao)
export const voltarAoEstimadoAcao = editando(servidor.voltarAoEstimadoAcao)
export const encerrarContaAPagarAcao = editando(servidor.encerrarContaAPagarAcao)
export const excluirContaAPagarAcao = editando(servidor.excluirContaAPagarAcao)
export const marcarContaPagaAcao = editando(servidor.marcarContaPagaAcao)
export const desmarcarContaPagaAcao = editando(servidor.desmarcarContaPagaAcao)
export const confirmarPagamentoExtratoAcao = editando(servidor.confirmarPagamentoExtratoAcao)
export const vincularAoExtratoAcao = editando(servidor.vincularAoExtratoAcao)
export const recusarSugestaoAcao = editando(servidor.recusarSugestaoAcao)
export const resolverDuplicidadeAcao = editando(servidor.resolverDuplicidadeAcao)
export const removerOrcamentoSubAcao = editando(servidor.removerOrcamentoSubAcao)
export const excluirOrcamentoLinhaAcao = editando(servidor.excluirOrcamentoLinhaAcao)
export const incluirOrcamentoLinhaAcao = editando(servidor.incluirOrcamentoLinhaAcao)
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
