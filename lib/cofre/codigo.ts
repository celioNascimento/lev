import { deBase64 } from './cripto'

// O "código de conferência": 4 palavras curtas tiradas da chave PÚBLICA de uma pessoa (resumo SHA-256). Servem para quem libera o cofre da
// Família ter certeza de que está dando a chave à pessoa certa, e não a alguém que se pôs no meio (o servidor poderia trocar a chave pública).
// A pessoa nova vê o código na tela dela; quem libera vê o código da chave que o servidor mostrou. Se forem iguais, é a mesma chave.
//
// 48 bits: 4 palavras de 12 bits. Cada palavra = 2 sílabas (consoante + vogal), 64 sílabas possíveis, fácil de ler em voz alta.
// Forjar uma chave com o mesmo código exigiria cerca de 2^48 tentativas.

const CONSOANTES = 'bdfgjklmnprstvzx' // 16
const VOGAIS = 'aeio' // 4
const DOMINIO = 'lev-cofre:v1:codigo'

const silaba = (n: number) => CONSOANTES[n >> 2] + VOGAIS[n & 3]

export const PALAVRAS_CODIGO = 4

// 12 bits viram uma palavra de 2 sílabas.
const palavra = (n12: number) => silaba(n12 >> 6) + silaba(n12 & 63)

export async function codigoDaChavePublica(chavePublicaB64: string): Promise<string> {
  const prefixo = new TextEncoder().encode(DOMINIO)
  const chave = deBase64(chavePublicaB64)
  const junto = new Uint8Array(prefixo.length + chave.length)
  junto.set(prefixo, 0)
  junto.set(chave, prefixo.length)
  const resumo = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', junto as BufferSource))
  // 6 bytes = 48 bits = 4 grupos de 12 bits.
  const r = resumo
  const grupos = [(r[0] << 4) | (r[1] >> 4), ((r[1] & 15) << 8) | r[2], (r[3] << 4) | (r[4] >> 4), ((r[4] & 15) << 8) | r[5]]
  return grupos.map(palavra).join(' ')
}
