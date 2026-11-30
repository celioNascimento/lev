// Curva suave por uma lista de pontos, para o gráfico do saldo. Função pura (devolve o `d` de um <path> SVG).
//
// Usa interpolação cúbica monótona (Fritsch–Carlson): a curva passa exatamente por todos os pontos e nunca
// sobe acima do maior nem desce abaixo do menor. Isso importa aqui: uma curva "livre" (tipo Catmull-Rom)
// faria barriga abaixo do trecho parado depois de um pico de salário, mostrando um saldo que nunca existiu.
// Trecho parado (mesmo valor) fica reto.

export type PontoXY = { x: number; y: number }

const f = (n: number) => n.toFixed(1)

export function caminhoSuave(pontos: PontoXY[]): string {
  const n = pontos.length
  if (n < 2) return ''

  // Inclinação de cada trecho entre dois pontos vizinhos.
  const dx: number[] = []
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx.push(pontos[i + 1].x - pontos[i].x)
    m.push(dx[i] > 0 ? (pontos[i + 1].y - pontos[i].y) / dx[i] : 0)
  }

  // Inclinação da curva em cada ponto: zero em picos, vales e trechos parados; média nos demais.
  const t: number[] = new Array(n).fill(0)
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2

  // Limita as inclinações para a curva não passar dos pontos vizinhos.
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0
      t[i + 1] = 0
      continue
    }
    const a = t[i] / m[i]
    const b = t[i + 1] / m[i]
    const s = a * a + b * b
    if (s > 9) {
      const k = 3 / Math.sqrt(s)
      t[i] = k * a * m[i]
      t[i + 1] = k * b * m[i]
    }
  }

  let d = `M${f(pontos[0].x)} ${f(pontos[0].y)}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += ` C${f(pontos[i].x + h)} ${f(pontos[i].y + t[i] * h)} ${f(pontos[i + 1].x - h)} ${f(pontos[i + 1].y - t[i + 1] * h)} ${f(pontos[i + 1].x)} ${f(pontos[i + 1].y)}`
  }
  return d
}
