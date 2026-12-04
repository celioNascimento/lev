// Gerador de senha forte. Usa o sorteio seguro do navegador (crypto.getRandomValues), nunca Math.random.

export type OpcoesSenha = { tamanho: number; minusculas: boolean; maiusculas: boolean; numeros: boolean; simbolos: boolean; semAmbiguos: boolean }

export const OPCOES_PADRAO: OpcoesSenha = { tamanho: 20, minusculas: true, maiusculas: true, numeros: true, simbolos: true, semAmbiguos: true }
export const TAMANHO_MIN = 8
export const TAMANHO_MAX = 64

const CLASSES = {
  minusculas: 'abcdefghijklmnopqrstuvwxyz',
  maiusculas: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numeros: '0123456789',
  simbolos: '!@#$%&*?-_=+',
} as const
const AMBIGUOS = /[Il1O0o]/g

export type Sorteio = (n: number) => number

// Inteiro uniforme em [0, n). Descarta os valores que enviesariam o resultado (viés de módulo).
export function inteiroAleatorio(n: number): number {
  if (!Number.isInteger(n) || n <= 0 || n > 2 ** 32) throw new Error('Limite inválido para o sorteio.')
  const limite = Math.floor(2 ** 32 / n) * n
  const buf = new Uint32Array(1)
  do {
    globalThis.crypto.getRandomValues(buf)
  } while (buf[0] >= limite)
  return buf[0] % n
}

// Devolve '' se nenhuma classe de caracteres foi escolhida.
export function gerarSenha(opcoes: OpcoesSenha, sorteio: Sorteio = inteiroAleatorio): string {
  const limpar = (s: string) => (opcoes.semAmbiguos ? s.replace(AMBIGUOS, '') : s)
  const classes = (Object.keys(CLASSES) as (keyof typeof CLASSES)[]).filter((k) => opcoes[k]).map((k) => limpar(CLASSES[k]))
  if (classes.length === 0) return ''
  const tamanho = Math.min(TAMANHO_MAX, Math.max(TAMANHO_MIN, classes.length, Math.trunc(opcoes.tamanho) || OPCOES_PADRAO.tamanho))
  const todos = classes.join('')
  const caracteres: string[] = classes.map((c) => c[sorteio(c.length)])
  while (caracteres.length < tamanho) caracteres.push(todos[sorteio(todos.length)])
  // Embaralha (Fisher-Yates) para que os garantidos não fiquem sempre no começo.
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = sorteio(i + 1)
    ;[caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]]
  }
  return caracteres.join('')
}
