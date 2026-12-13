// O balanço da semana no celular (docs/passagem-analises.md, "Balanço semanal"): a análise do Levia resumida num aviso curto.
// Só regras puras, sem banco nem rede. O aviso passa pelo FCM (fora do Brasil), então leva o mínimo: contagens e percentuais sempre;
// valores em reais só para quem mantém ligado "Mostrar valores"; nunca título de compromisso, nome de conta nem de pessoa.

import type { Analise } from '@/lib/analises/analise'
import { formatarReais } from '@/lib/financas/formatar'
import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { rotuloMes } from '@/lib/financas/periodo'

export const TITULO_DO_BALANCO = 'Balanço da semana'
export const URL_DO_BALANCO = '/analises'
// Mesma tag em todo balanço: um novo substitui o anterior em vez de empilhar.
export const TAG_DO_BALANCO = 'balanco-semanal'

// Um aviso por pessoa e por domingo: a chave grava que já saiu (cabe nos 120 caracteres da tabela de avisos enviados).
export const chaveDoBalanco = (hoje: string) => `balanco:${hoje}`

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const nomeDoMes = (mes: string) => rotuloMes(mes).split(' de ')[0]

export function avisoDoBalanco(a: Analise, mostrarValores: boolean): Aviso {
  const { resumo } = a
  const linhas: string[] = []

  // Gasto até hoje contra o mesmo ponto do mês anterior.
  const variacao = resumo.variacaoPercentual
  if (variacao !== null && variacao !== 0) {
    const contra = `${Math.abs(Math.round(variacao))}% ${variacao > 0 ? 'a mais' : 'a menos'} que em ${nomeDoMes(a.mesAnterior)}`
    linhas.push(mostrarValores ? `Gasto do mês: ${formatarReais(resumo.gastoAtual)}, ${contra}.` : `Gasto ${contra}.`)
  } else if (mostrarValores && resumo.gastoAtual > 0) {
    linhas.push(`Gasto do mês: ${formatarReais(resumo.gastoAtual)}.`)
  }

  // Sobra do mês: negativa sempre avisa; o valor só com "Mostrar valores".
  if (resumo.sobraDoMes !== null && resumo.sobraDoMes < 0) {
    linhas.push(mostrarValores ? `Faltam ${formatarReais(-resumo.sobraDoMes)} para fechar o mês.` : 'A sobra do mês está negativa.')
  } else if (mostrarValores && resumo.sobraDoMes !== null && resumo.sobraDoMes > 0) {
    linhas.push(`Sobra do mês: ${formatarReais(resumo.sobraDoMes)}.`)
  }

  // O que pede atenção, só em contagem.
  if (resumo.pontos > 0) {
    const urgentes = resumo.urgentes > 0 ? ` (${resumo.urgentes === 1 ? '1 urgente' : `${resumo.urgentes} urgentes`})` : ''
    linhas.push(`${plural(resumo.pontos, 'ponto pede atenção', 'pontos pedem atenção')}${urgentes}.`)
  } else {
    linhas.push('Nada pedindo atenção.')
  }

  // A semana que vem, só em contagem (sem título nem nome).
  const contas = a.proximosDias.filter((p) => p.tipo === 'conta').length
  const outros = a.proximosDias.length - contas
  const semana = [contas > 0 ? plural(contas, 'conta a pagar', 'contas a pagar') : null, outros > 0 ? plural(outros, 'compromisso ou tarefa', 'compromissos ou tarefas') : null].filter(Boolean)
  linhas.push(semana.length > 0 ? `Próximos 7 dias: ${semana.join(' e ')}.` : 'Próximos 7 dias livres.')

  return { titulo: TITULO_DO_BALANCO, corpo: linhas.join(' '), url: URL_DO_BALANCO, tag: TAG_DO_BALANCO }
}
