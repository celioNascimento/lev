import { CATEGORIA_TRANSFERENCIA_PROPRIA } from './categorias'
import { diaLocal } from './classificar'

// Salário que aparece duas vezes: entra no banco do salário ("Salary") e depois chega ao outro banco como transferência da
// mesma pessoa. O salário é o primeiro; o que chegou ao outro banco é só o mesmo dinheiro mudando de conta, nunca renda.
// Função pura: devolve os ids das entradas "espelho" (as do outro banco), para quem lê tratar como transferência própria.

export const CATEGORIA_SALARIO = 'Salary'

export type LancamentoParaPar = {
  id: string
  contaId: string
  contaTipo: 'BANK' | 'CREDIT'
  // Como veio do banco: na conta corrente positivo = entrou.
  valor: number
  data: string // ISO com fuso
  categoria: string | null
  manual?: boolean
}

// A transferência pode aparecer até 1 dia antes do salário (fuso) e até 5 dias depois (fim de semana, feriado).
const DIAS_ANTES = 1
const DIAS_DEPOIS = 5
// Quantos créditos de salário entram na soma (ex.: salário + 13º no mesmo dia). Passou disso, não pareia.
const MAX_CREDITOS = 6

const centavos = (n: number) => Math.round(n * 100)

const numeroDoDia = (dia: string) => Math.floor(Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10))) / 86_400_000)

// Menor combinação de créditos (por quantidade) cuja soma é exatamente `alvo`, ou null.
function combinacao(creditos: readonly LancamentoParaPar[], alvo: number): LancamentoParaPar[] | null {
  let melhor: LancamentoParaPar[] | null = null
  const total = 1 << creditos.length
  for (let mascara = 1; mascara < total; mascara++) {
    const escolhidos: LancamentoParaPar[] = []
    let soma = 0
    for (let i = 0; i < creditos.length; i++) {
      if (mascara & (1 << i)) {
        escolhidos.push(creditos[i])
        soma += centavos(creditos[i].valor)
      }
    }
    if (soma === alvo && (!melhor || escolhidos.length < melhor.length)) melhor = escolhidos
  }
  return melhor
}

export function entradasEspelhoDeSalario(lancamentos: readonly LancamentoParaPar[]): Set<string> {
  const entradas = lancamentos.filter((l) => l.contaTipo === 'BANK' && !l.manual && l.valor > 0)
  const salarios = entradas.filter((l) => l.categoria === CATEGORIA_SALARIO)
  const candidatas = entradas.filter((l) => l.categoria === CATEGORIA_TRANSFERENCIA_PROPRIA).sort((a, b) => a.data.localeCompare(b.data))
  const usados = new Set<string>()
  const espelhos = new Set<string>()

  for (const e of candidatas) {
    const diaE = numeroDoDia(diaLocal(e.data))
    const proximos = salarios
      .filter((s) => !usados.has(s.id) && s.contaId !== e.contaId)
      .map((s) => ({ s, diferenca: diaE - numeroDoDia(diaLocal(s.data)) }))
      .filter(({ diferenca }) => diferenca >= -DIAS_ANTES && diferenca <= DIAS_DEPOIS)
      .sort((a, b) => Math.abs(a.diferenca) - Math.abs(b.diferenca))
      .slice(0, MAX_CREDITOS)
      .map(({ s }) => s)
    const par = combinacao(proximos, centavos(e.valor))
    if (!par) continue
    espelhos.add(e.id)
    for (const s of par) usados.add(s.id)
  }
  return espelhos
}
