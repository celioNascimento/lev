'use client'

import { useState } from 'react'
import { criarContaAPagarAcao, desmarcarContaPagaAcao, editarContaAPagarAcao, encerrarContaAPagarAcao, excluirContaAPagarAcao, marcarContaPagaAcao } from '@/app/contas/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { Recorrencia } from '@/lib/financas/contas-a-pagar'

type Resposta = { ok: true } | { ok: false; erro: string }

export type AcoesContasAPagar = {
  criar: typeof criarContaAPagarAcao
  editar: typeof editarContaAPagarAcao
  encerrar: typeof encerrarContaAPagarAcao
  excluir: typeof excluirContaAPagarAcao
  marcar: typeof marcarContaPagaAcao
  desmarcar: typeof desmarcarContaPagaAcao
}

export const ACOES_CONTAS_A_PAGAR: AcoesContasAPagar = {
  criar: criarContaAPagarAcao,
  editar: editarContaAPagarAcao,
  encerrar: encerrarContaAPagarAcao,
  excluir: excluirContaAPagarAcao,
  marcar: marcarContaPagaAcao,
  desmarcar: desmarcarContaPagaAcao,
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
