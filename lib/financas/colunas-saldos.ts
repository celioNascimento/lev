import { formatarReais } from './formatar'
import type { SaldosDoMes } from './saldos'

// Os números do topo da aba Mês, prontos para o cabeçalho. Função pura.
// Esquerda: onde o mês começou. Meio: o saldo de hoje (ou o do fim, num mês que já acabou). Direita: o previsto, só no mês em andamento.

export type ColunaSaldo = { rotulo: string; valor: string; tom?: 'bom' | 'ruim' }

const tom = (v: number) => (v < 0 ? ('ruim' as const) : undefined)

export function colunasDe(s: SaldosDoMes): ColunaSaldo[] {
  return [
    { rotulo: 'Saldo inicial', valor: formatarReais(s.inicial), tom: tom(s.inicial) },
    { rotulo: s.noFimDoMes ? 'Saldo no fim' : 'Saldo atual', valor: formatarReais(s.atual), tom: tom(s.atual) },
    ...(s.previsto === null ? [] : [{ rotulo: 'Saldo previsto', valor: formatarReais(s.previsto), tom: tom(s.previsto) }]),
  ]
}
