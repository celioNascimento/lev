'use client'

import { useState } from 'react'
import { confirmarPagamentoExtratoAcao, criarContaAPagarAcao, definirValorDoMesAcao, desmarcarContaPagaAcao, editarContaAPagarAcao, encerrarContaAPagarAcao, excluirContaAPagarAcao, marcarContaPagaAcao, recusarSugestaoAcao, resolverDuplicidadeAcao, vincularAoExtratoAcao, voltarAoEstimadoAcao } from '@/app/contas/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { Recorrencia } from '@/lib/financas/contas-a-pagar'
import type { Correspondencia } from '@/lib/financas/contas-a-pagar-extrato'

type Resposta = { ok: true } | { ok: false; erro: string }

export type AcoesContasAPagar = {
  criar: typeof criarContaAPagarAcao
  editar: typeof editarContaAPagarAcao
  encerrar: typeof encerrarContaAPagarAcao
  excluir: typeof excluirContaAPagarAcao
  marcar: typeof marcarContaPagaAcao
  desmarcar: typeof desmarcarContaPagaAcao
  confirmarExtrato: typeof confirmarPagamentoExtratoAcao
  recusar: typeof recusarSugestaoAcao
  duplicidade: typeof resolverDuplicidadeAcao
  vincular: typeof vincularAoExtratoAcao
  valorDoMes: typeof definirValorDoMesAcao
  voltarAoEstimado: typeof voltarAoEstimadoAcao
}

export const ACOES_CONTAS_A_PAGAR: AcoesContasAPagar = {
  criar: criarContaAPagarAcao,
  editar: editarContaAPagarAcao,
  encerrar: encerrarContaAPagarAcao,
  excluir: excluirContaAPagarAcao,
  marcar: marcarContaPagaAcao,
  desmarcar: desmarcarContaPagaAcao,
  confirmarExtrato: confirmarPagamentoExtratoAcao,
  recusar: recusarSugestaoAcao,
  duplicidade: resolverDuplicidadeAcao,
  vincular: vincularAoExtratoAcao,
  valorDoMes: definirValorDoMesAcao,
  voltarAoEstimado: voltarAoEstimadoAcao,
}

// Marcar uma conta como paga: pelo banco (só marca) ou em dinheiro (também lança o gasto).
export function usePagarConta(acoes: AcoesContasAPagar, manuais: { id: string }[], hoje: string, aoConcluir: () => void) {
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje)
  const [contaManualId, setContaManualId] = useState(manuais[0]?.id ?? '')
  const envio = useEnvioSaude<{ contaId: string; competencia: string; forma: 'banco' | 'dinheiro' }>((e) =>
    acoes.marcar({ ...e, valorReal: valor, pagoEm: data, contaManualId: e.forma === 'dinheiro' ? contaManualId : undefined }) as Promise<Resposta>,
  )
  async function pagar(contaId: string, competencia: string, forma: 'banco' | 'dinheiro') {
    if (await envio.enviar({ contaId, competencia, forma })) aoConcluir()
  }
  return { valor, setValor, data, setData, contaManualId, setContaManualId, enviando: envio.enviando, erro: envio.erro, pagar }
}

// Desmarcar, encerrar a partir de um mês e excluir uma conta.
export function useGerirConta(acoes: AcoesContasAPagar, aoConcluir: () => void) {
  const desmarcar = useEnvioSaude<{ contaId: string; competencia: string }>((e) => acoes.desmarcar(e) as Promise<Resposta>)
  const encerrar = useEnvioSaude<{ id: string; mes: string }>((e) => acoes.encerrar(e) as Promise<Resposta>)
  const excluir = useEnvioSaude<string>((id) => acoes.excluir(id) as Promise<Resposta>)
  const enviando = desmarcar.enviando || encerrar.enviando || excluir.enviando
  const erro = desmarcar.erro ?? encerrar.erro ?? excluir.erro
  return {
    enviando,
    erro,
    desmarcar: async (contaId: string, competencia: string) => { if (await desmarcar.enviar({ contaId, competencia })) aoConcluir() },
    encerrar: async (id: string, mes: string) => { if (await encerrar.enviar({ id, mes })) aoConcluir() },
    excluir: async (id: string) => { if (await excluir.enviar(id)) aoConcluir() },
  }
}

// "Valor deste mês": o valor esperado só daquele mês (ex.: a fatura chegou), ou voltar ao estimado da conta.
// `inicial` é o valor que o mês vale hoje (o ajustado ou o estimado).
export function useValorDoMes(acoes: AcoesContasAPagar, conta: { contaId: string; competencia: string }, inicial: number, aoConcluir: () => void) {
  const [valor, setValor] = useState(String(inicial).replace('.', ','))
  const salvar = useEnvioSaude<string>((v) => acoes.valorDoMes({ contaId: conta.contaId, competencia: conta.competencia, valor: v }) as Promise<Resposta>)
  const voltar = useEnvioSaude<null>(() => acoes.voltarAoEstimado({ contaId: conta.contaId, competencia: conta.competencia }) as Promise<Resposta>)
  return {
    valor,
    setValor,
    enviando: salvar.enviando || voltar.enviando,
    erro: salvar.erro ?? voltar.erro,
    salvar: async () => { if (await salvar.enviar(valor)) aoConcluir() },
    voltarAoEstimado: async () => { if (await voltar.enviar(null)) aoConcluir() },
  }
}

// Vincular a conta a uma saída do extrato escolhida à mão.
export function useVincularConta(acoes: AcoesContasAPagar, aoConcluir: () => void) {
  const envio = useEnvioSaude<{ contaId: string; competencia: string; transacaoId: string }>((e) => acoes.vincular(e) as Promise<Resposta>)
  return {
    enviando: envio.enviando,
    erro: envio.erro,
    vincular: async (contaId: string, competencia: string, transacaoId: string) => { if (await envio.enviar({ contaId, competencia, transacaoId })) aoConcluir() },
  }
}

export type CamposConta = { nome: string; grupo: string; sub: string; valor: string; recorrencia: Recorrencia; dia: string; mes: string; data: string }

// Cadastrar uma conta nova ou editar nome, categoria e valor estimado de uma que existe.
export function useFormContaAPagar(inicial: CamposConta, acoes: AcoesContasAPagar, editandoId: string | undefined, aoConcluir: () => void) {
  const [campos, setCampos] = useState(inicial)
  const envio = useEnvioSaude<CamposConta>((c) =>
    (editandoId
      ? acoes.editar({ id: editandoId, nome: c.nome, grupo: c.grupo, sub: c.sub, valorEstimado: c.valor })
      : acoes.criar({ nome: c.nome, grupo: c.grupo, sub: c.sub, recorrencia: c.recorrencia, dia: c.dia, mes: c.mes, data: c.data, valorEstimado: c.valor })) as Promise<Resposta>,
  )
  const mudar = <K extends keyof CamposConta>(k: K, v: CamposConta[K]) => setCampos((c) => ({ ...c, [k]: v }))
  async function enviar() {
    if (await envio.enviar(campos)) aoConcluir()
  }
  return { campos, mudar, enviando: envio.enviando, erro: envio.erro, enviar }
}

// Responder ao aviso do extrato: confirmar que a conta foi paga (ou que é o mesmo pagamento) ou dizer que não é essa saída.
export function useCorrespondencia(acoes: AcoesContasAPagar) {
  const confirmar = useEnvioSaude<Correspondencia>((c) => acoes.confirmarExtrato({ contaId: c.contaId, competencia: c.competencia, transacaoId: c.transacaoId }) as Promise<Resposta>)
  const recusar = useEnvioSaude<Correspondencia>((c) => acoes.recusar({ contaId: c.contaId, competencia: c.competencia, transacaoId: c.transacaoId }) as Promise<Resposta>)
  const duplicidade = useEnvioSaude<{ c: Correspondencia; mesmo: boolean }>(({ c, mesmo }) =>
    acoes.duplicidade({ contaId: c.contaId, competencia: c.competencia, transacaoId: c.transacaoId, mesmo }) as Promise<Resposta>,
  )
  return {
    enviando: confirmar.enviando || recusar.enviando || duplicidade.enviando,
    erro: confirmar.erro ?? recusar.erro ?? duplicidade.erro,
    confirmar: (c: Correspondencia) => confirmar.enviar(c),
    recusar: (c: Correspondencia) => recusar.enviar(c),
    ehOMesmo: (c: Correspondencia) => duplicidade.enviar({ c, mesmo: true }),
    saoDois: (c: Correspondencia) => duplicidade.enviar({ c, mesmo: false }),
  }
}
