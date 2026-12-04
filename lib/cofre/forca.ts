// Quão forte é uma senha. Uma estimativa simples e honesta (comprimento x variedade de caracteres), com penalidade para repetição,
// sequências e senhas comuns. Serve para avisar a pessoa; não é garantia.

export type Forca = { nivel: 0 | 1 | 2 | 3; rotulo: 'Fraca' | 'Razoável' | 'Boa' | 'Forte'; bits: number }

export const MESTRA_MINIMA = 12
const BITS_MINIMOS_MESTRA = 55

const COMUNS = ['password', 'senha123', '123456', '12345678', 'qwerty', 'abcdef', '111111', '000000', 'admin', 'letmein', 'iloveyou', 'mudar123', 'brasil', 'abc123']

function repertorio(s: string): number {
  let n = 0
  if (/[a-z]/.test(s)) n += 26
  if (/[A-Z]/.test(s)) n += 26
  if (/[0-9]/.test(s)) n += 10
  if (/[^a-zA-Z0-9]/.test(s)) n += 32
  return n
}

const ehComum = (s: string) => COMUNS.some((c) => s.toLowerCase().includes(c))

export function estimarForca(senha: string): Forca {
  if (!senha || ehComum(senha)) return { nivel: 0, rotulo: 'Fraca', bits: 0 }
  // Caracteres iguais seguidos e sequências (abc, 123) não somam como variedade.
  let efetivo = 0
  for (let i = 0; i < senha.length; i++) {
    const c = senha.charCodeAt(i)
    const p = i > 0 ? senha.charCodeAt(i - 1) : -10
    if (c === p || Math.abs(c - p) === 1) continue
    efetivo++
  }
  const bits = Math.round(Math.log2(Math.max(2, repertorio(senha))) * efetivo)
  const nivel = bits < 40 ? 0 : bits < 60 ? 1 : bits < 80 ? 2 : 3
  return { nivel, rotulo: (['Fraca', 'Razoável', 'Boa', 'Forte'] as const)[nivel], bits }
}

type Avaliacao = { ok: true; forca: Forca } | { ok: false; erro: string; forca: Forca }

// A senha-mestra é a defesa contra quem copiar o banco e tentar adivinhar offline: precisa ser longa e fora das comuns.
// Uma frase de várias palavras serve bem (ex.: quatro palavras sem relação).
export function avaliarMestra(senha: string): Avaliacao {
  const forca = estimarForca(senha)
  if (senha.length < MESTRA_MINIMA) return { ok: false, erro: `Use pelo menos ${MESTRA_MINIMA} caracteres. Uma frase com 4 palavras serve bem.`, forca }
  if (ehComum(senha)) return { ok: false, erro: 'Essa senha é comum demais. Escolha outra.', forca }
  if (forca.bits < BITS_MINIMOS_MESTRA) return { ok: false, erro: 'Ainda está fraca. Acrescente palavras ou misture letras, números e símbolos.', forca }
  return { ok: true, forca }
}
