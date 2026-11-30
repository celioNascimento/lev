import type { PontoSaldo } from './serie-saldo'

// Escolhe poucos pontos do saldo diário para o gráfico ficar limpo. Função pura.
// Fica com: o começo (saldo inicial), de 5 em 5 dias, o último dia (o fim do mês ou hoje, como os números do topo)
// e os dias do maior e do menor saldo, para um pico ou vale entre duas amostras nunca sumir do desenho.
// Os pontos são os originais (mesmo saldo calculado no extrato); nada é inventado.

const PASSO = 5

export function amostrarReais(reais: PontoSaldo[]): PontoSaldo[] {
  if (reais.length <= 2) return reais

  const porDia = new Map(reais.map((p) => [p.dia, p]))
  const escolhidos = new Map<number, PontoSaldo>()
  const pegar = (dia: number) => {
    const p = porDia.get(dia)
    if (p) escolhidos.set(dia, p)
  }

  const ultimo = reais[reais.length - 1].dia
  pegar(reais[0].dia)
  for (let d = PASSO; d < ultimo; d += PASSO) pegar(d)
  pegar(ultimo)

  let maior = reais[0]
  let menor = reais[0]
  for (const p of reais) {
    if (p.saldo > maior.saldo) maior = p
    if (p.saldo < menor.saldo) menor = p
  }
  escolhidos.set(maior.dia, maior)
  escolhidos.set(menor.dia, menor)

  return [...escolhidos.values()].sort((a, b) => a.dia - b.dia)
}
