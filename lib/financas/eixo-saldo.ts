// Eixos do gráfico do saldo. Funções puras.

const f = (casas: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
const inteiro = f(0)
const centavos = f(2)

// Valores do eixo lateral: `quantidade` números igualmente espaçados do menor ao maior (como 0, 60, 120, 181 na referência).
// Sem variação (menor = maior) devolve um valor só.
export function ticksDoEixo(menor: number, maior: number, quantidade = 4): number[] {
  if (maior - menor < 0.005 || quantidade < 2) return [menor]
  return Array.from({ length: quantidade }, (_, i) => menor + ((maior - menor) * i) / (quantidade - 1))
}

// Número do eixo sem "R$" e sem centavos ("44.040"); quando a variação é pequena (menos de R$ 10), com centavos para os valores não se repetirem.
export function formatarTick(valor: number, amplitude: number): string {
  return (amplitude < 10 ? centavos : inteiro).format(valor)
}

// "2026-11-25" -> "25/11"
export const diaMesCurto = (aaaaMmDd: string): string => `${aaaaMmDd.slice(8, 10)}/${aaaaMmDd.slice(5, 7)}`

// Rótulos de baixo de um mês inteiro: o começo (dia 1), de 7 em 7 dias e o último dia. `x` é o dia do eixo (0 = começo do mês).
export function eixoDoMes(mes: string, diasNoMes: number): { x: number; texto: string }[] {
  const dd = (n: number) => String(n).padStart(2, '0')
  const xs = [0, 7, 14, 21].filter((d) => d < diasNoMes - 3)
  xs.push(diasNoMes)
  return xs.map((x) => ({ x, texto: `${dd(x === 0 ? 1 : x)}/${mes.slice(5, 7)}` }))
}
