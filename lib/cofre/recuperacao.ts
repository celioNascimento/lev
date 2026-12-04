// A chave de recuperação: 32 bytes aleatórios mostrados como 52 letras e números (alfabeto Crockford, sem I, L, O, U), em grupos de 4.
// Pensada para ser copiada à mão: ao ler, aceita minúsculas, espaços e traços, e troca I/L por 1 e O por 0.

const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const BYTES_CHAVE = 32
export const LETRAS_CHAVE = 52

export function codificarChave(bytes: Uint8Array): string {
  if (bytes.length !== BYTES_CHAVE) throw new Error('A chave de recuperação deve ter 32 bytes.')
  let saida = ''
  let acumulado = 0
  let bits = 0
  for (const b of bytes) {
    acumulado = (acumulado << 8) | b
    bits += 8
    while (bits >= 5) {
      saida += ALFABETO[(acumulado >> (bits - 5)) & 31]
      bits -= 5
    }
    acumulado &= (1 << bits) - 1
  }
  if (bits > 0) saida += ALFABETO[(acumulado << (5 - bits)) & 31]
  return saida.match(/.{1,4}/g)!.join('-')
}

// Só as letras e números da chave, já corrigidos (para comparar e decodificar).
export function limparChave(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
}

// Devolve os 32 bytes, ou null se o texto não é uma chave válida (tamanho, letra inválida ou fim adulterado).
export function decodificarChave(texto: string): Uint8Array | null {
  const limpo = limparChave(texto)
  if (limpo.length !== LETRAS_CHAVE) return null
  const bytes = new Uint8Array(BYTES_CHAVE)
  let acumulado = 0
  let bits = 0
  let i = 0
  for (const c of limpo) {
    const v = ALFABETO.indexOf(c)
    if (v < 0) return null
    acumulado = (acumulado << 5) | v
    bits += 5
    if (bits >= 8) {
      if (i < BYTES_CHAVE) bytes[i++] = (acumulado >> (bits - 8)) & 255
      bits -= 8
    }
    acumulado &= (1 << bits) - 1
  }
  // Sobram 4 bits no fim; no que foi gerado por nós são zero. Se não forem, houve erro de digitação.
  if (i !== BYTES_CHAVE || acumulado !== 0) return null
  return bytes
}
