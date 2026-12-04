import { argon2id } from 'hash-wasm'
import { FORMATO, KDF_PADRAO, type ParamsKdf, type PerfilCofre } from './formato'
import { BYTES_CHAVE, codificarChave, decodificarChave } from './recuperacao'

// A criptografia do cofre. Só WebCrypto (AES-256-GCM, HKDF, ECDH P-256) + Argon2id; nada inventado. Roda no aparelho: o servidor
// nunca recebe senha, chave ou texto aberto (docs/passagem-cofre-de-senhas.md).
//
//  mestra --Argon2id(salt)--> chave da mestra --abre--> VK (chave do cofre, 256 bits)
//  chave de recuperação --HKDF--> chave de recuperação --abre--> a mesma VK
//  VK cifra: cada item (AES-GCM, IV aleatório, AAD = casa + id) e a chave privada ECDH da pessoa.
//
// A VK só existe aberta na memória, como CryptoKey NÃO extraível. Por isso trocar a mestra ou a chave de recuperação pede a mestra
// (ou a recuperação) de novo: é ela que reabre os bytes da VK para reenvelopar.

export { FORMATO, KDF_PADRAO, type ParamsKdf, type PerfilCofre } from './formato'

export type SessaoCofre = { vk: CryptoKey }

export type CodigoErro = 'mestra_errada' | 'recuperacao_invalida' | 'bloco_invalido' | 'formato'

export class ErroCofre extends Error {
  readonly codigo: CodigoErro
  constructor(codigo: CodigoErro) {
    super(codigo)
    this.name = 'ErroCofre'
    this.codigo = codigo
  }
}

const AAD_VK_MESTRA = 'lev-cofre:v1:vk:mestra'
const AAD_VK_RECUPERACAO = 'lev-cofre:v1:vk:recuperacao'
const AAD_CHAVE_PRIVADA = 'lev-cofre:v1:chave-privada'
const INFO_RECUPERACAO = 'lev-cofre:v1:recuperacao'
const aadItem = (casaId: string, id: string) => `lev-cofre:v1:item:${casaId}:${id}`

const subtle = () => globalThis.crypto.subtle
const aleatorio = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n))
const textoParaBytes = (t: string) => new TextEncoder().encode(t)

export function paraBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export function deBase64(b64: string): Uint8Array {
  const s = atob(b64)
  const bytes = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i)
  return bytes
}

async function chaveAes(bytes: Uint8Array): Promise<CryptoKey> {
  return subtle().importKey('raw', bytes as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function chaveDaMestra(mestra: string, saltB64: string, kdf: ParamsKdf): Promise<CryptoKey> {
  const bruto = await argon2id({
    password: mestra.normalize('NFKC'),
    salt: deBase64(saltB64),
    parallelism: kdf.p,
    iterations: kdf.t,
    memorySize: kdf.m,
    hashLength: 32,
    outputType: 'binary',
  })
  return chaveAes(new Uint8Array(bruto))
}

async function chaveDaRecuperacao(bytes: Uint8Array): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', bytes as BufferSource, 'HKDF', false, ['deriveKey'])
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: textoParaBytes(INFO_RECUPERACAO) },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

// "iv.texto cifrado", os dois em base64. A AAD amarra o bloco ao seu lugar (um bloco não vale em outro lugar).
async function selar(chave: CryptoKey, dados: Uint8Array, aad: string): Promise<string> {
  const iv = aleatorio(12)
  const cifrado = await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: textoParaBytes(aad) as BufferSource }, chave, dados as BufferSource)
  return `${paraBase64(iv)}.${paraBase64(new Uint8Array(cifrado))}`
}

async function abrir(chave: CryptoKey, selado: string, aad: string): Promise<Uint8Array> {
  const [iv, cifrado] = selado.split('.')
  if (!iv || !cifrado) throw new ErroCofre('bloco_invalido')
  try {
    const claro = await subtle().decrypt({ name: 'AES-GCM', iv: deBase64(iv) as BufferSource, additionalData: textoParaBytes(aad) as BufferSource }, chave, deBase64(cifrado) as BufferSource)
    return new Uint8Array(claro)
  } catch {
    throw new ErroCofre('bloco_invalido')
  }
}

function conferirFormato(perfil: PerfilCofre) {
  if (perfil.formato !== FORMATO) throw new ErroCofre('formato')
}

async function vkBrutaPelaMestra(mestra: string, perfil: PerfilCofre): Promise<Uint8Array> {
  conferirFormato(perfil)
  const chave = await chaveDaMestra(mestra, perfil.salt, perfil.kdf)
  try {
    return await abrir(chave, perfil.vkMestra, AAD_VK_MESTRA)
  } catch {
    throw new ErroCofre('mestra_errada')
  }
}

async function vkBrutaPelaRecuperacao(chaveTexto: string, perfil: PerfilCofre): Promise<Uint8Array> {
  conferirFormato(perfil)
  const bytes = decodificarChave(chaveTexto)
  if (!bytes) throw new ErroCofre('recuperacao_invalida')
  try {
    return await abrir(await chaveDaRecuperacao(bytes), perfil.vkRecuperacao, AAD_VK_RECUPERACAO)
  } catch {
    throw new ErroCofre('recuperacao_invalida')
  }
}

// Cria o cofre de uma pessoa. Devolve o perfil (para gravar), a chave de recuperação (mostrar UMA vez) e a sessão já aberta.
export async function criarCofre(mestra: string, kdf: ParamsKdf = KDF_PADRAO): Promise<{ perfil: PerfilCofre; chaveRecuperacao: string; sessao: SessaoCofre }> {
  const salt = paraBase64(aleatorio(16))
  const vkBruta = aleatorio(BYTES_CHAVE)
  const recuperacaoBruta = aleatorio(BYTES_CHAVE)
  const vk = await chaveAes(vkBruta)

  const par = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const publica = new Uint8Array(await subtle().exportKey('raw', par.publicKey))
  const privada = new Uint8Array(await subtle().exportKey('pkcs8', par.privateKey))

  const perfil: PerfilCofre = {
    formato: FORMATO,
    kdf,
    salt,
    vkMestra: await selar(await chaveDaMestra(mestra, salt, kdf), vkBruta, AAD_VK_MESTRA),
    vkRecuperacao: await selar(await chaveDaRecuperacao(recuperacaoBruta), vkBruta, AAD_VK_RECUPERACAO),
    chavePublica: paraBase64(publica),
    chavePrivadaEnv: await selar(vk, privada, AAD_CHAVE_PRIVADA),
  }
  return { perfil, chaveRecuperacao: codificarChave(recuperacaoBruta), sessao: { vk } }
}

export async function abrirComMestra(mestra: string, perfil: PerfilCofre): Promise<SessaoCofre> {
  return { vk: await chaveAes(await vkBrutaPelaMestra(mestra, perfil)) }
}

export async function abrirComRecuperacao(chaveTexto: string, perfil: PerfilCofre): Promise<SessaoCofre> {
  return { vk: await chaveAes(await vkBrutaPelaRecuperacao(chaveTexto, perfil)) }
}

export type NovosEnvelopesMestra = Pick<PerfilCofre, 'kdf' | 'salt' | 'vkMestra'>

async function reenvelopar(vkBruta: Uint8Array, novaMestra: string, kdf: ParamsKdf): Promise<NovosEnvelopesMestra> {
  const salt = paraBase64(aleatorio(16))
  return { kdf, salt, vkMestra: await selar(await chaveDaMestra(novaMestra, salt, kdf), vkBruta, AAD_VK_MESTRA) }
}

// Trocar a mestra: pede a atual. Só reenvelopa a VK (salt novo); os itens não mudam.
export async function trocarMestra(perfil: PerfilCofre, mestraAtual: string, novaMestra: string, kdf: ParamsKdf = KDF_PADRAO): Promise<NovosEnvelopesMestra> {
  return reenvelopar(await vkBrutaPelaMestra(mestraAtual, perfil), novaMestra, kdf)
}

// "Esqueci a mestra": a chave de recuperação abre a VK e a pessoa define uma mestra nova.
export async function redefinirMestraComRecuperacao(perfil: PerfilCofre, chaveTexto: string, novaMestra: string, kdf: ParamsKdf = KDF_PADRAO): Promise<NovosEnvelopesMestra> {
  return reenvelopar(await vkBrutaPelaRecuperacao(chaveTexto, perfil), novaMestra, kdf)
}

// Gera uma chave de recuperação nova (a antiga deixa de valer). Pede a mestra.
export async function novaChaveRecuperacao(perfil: PerfilCofre, mestraAtual: string): Promise<{ vkRecuperacao: string; chaveRecuperacao: string }> {
  const vkBruta = await vkBrutaPelaMestra(mestraAtual, perfil)
  const nova = aleatorio(BYTES_CHAVE)
  return { vkRecuperacao: await selar(await chaveDaRecuperacao(nova), vkBruta, AAD_VK_RECUPERACAO), chaveRecuperacao: codificarChave(nova) }
}

export type EnvelopeItem = { iv: string; blob: string }

// Cifra o conteúdo de um item. O id (gerado no aparelho) e a casa entram na AAD: o servidor não consegue trocar blocos entre itens.
export async function cifrarItem(sessao: SessaoCofre, conteudo: unknown, ctx: { casaId: string; id: string }): Promise<EnvelopeItem> {
  const iv = aleatorio(12)
  const cifrado = await subtle().encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: textoParaBytes(aadItem(ctx.casaId, ctx.id)) as BufferSource },
    sessao.vk,
    textoParaBytes(JSON.stringify(conteudo)) as BufferSource,
  )
  return { iv: paraBase64(iv), blob: paraBase64(new Uint8Array(cifrado)) }
}

export async function abrirItem<T>(sessao: SessaoCofre, envelope: EnvelopeItem, ctx: { casaId: string; id: string }): Promise<T> {
  try {
    const claro = await subtle().decrypt(
      { name: 'AES-GCM', iv: deBase64(envelope.iv) as BufferSource, additionalData: textoParaBytes(aadItem(ctx.casaId, ctx.id)) as BufferSource },
      sessao.vk,
      deBase64(envelope.blob) as BufferSource,
    )
    return JSON.parse(new TextDecoder().decode(claro)) as T
  } catch {
    throw new ErroCofre('bloco_invalido')
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Cofre da FAMÍLIA (PR 2). Existe UMA chave da família (CK, 256 bits) por casa; ela cifra os itens "Família" do mesmo jeito que a VK cifra
// os itens "Meu". Cada pessoa liberada guarda uma cópia da CK envelopada PARA ELA:
//
//   quem libera: ECDH(sua chave privada, chave pública de quem recebe) --HKDF--> chave do envelope --AES-GCM--> CK
//   quem recebe: ECDH(sua chave privada, chave pública de quem liberou) --HKDF--> a mesma chave do envelope --abre--> CK
//
// O servidor só vê o envelope e as chaves PÚBLICAS. A CK em bytes só existe aberta por instantes (para envelopar para outra pessoa); o uso
// do dia a dia é como CryptoKey NÃO extraível, só em memória. Quem criou a chave envelopa para si mesmo (ECDH com a própria chave pública).
// ---------------------------------------------------------------------------------------------------------------------------------

const INFO_ENVELOPE_CASA = 'lev-cofre:v1:envelope-casa'
const aadChaveDaCasa = (casaId: string, paraUserId: string) => `lev-cofre:v1:chave-casa:${casaId}:${paraUserId}`
const CURVA = { name: 'ECDH', namedCurve: 'P-256' } as const

export type EnvelopeDaCasa = { envelope: string; dePublica: string }

export function gerarChaveDaCasa(): Uint8Array {
  return aleatorio(BYTES_CHAVE)
}

async function chavePrivadaDaPessoa(sessao: SessaoCofre, perfil: Pick<PerfilCofre, 'chavePrivadaEnv'>): Promise<CryptoKey> {
  const pkcs8 = await abrir(sessao.vk, perfil.chavePrivadaEnv, AAD_CHAVE_PRIVADA)
  try {
    return await subtle().importKey('pkcs8', pkcs8 as BufferSource, CURVA, false, ['deriveBits'])
  } finally {
    pkcs8.fill(0)
  }
}

async function chaveDoEnvelope(privada: CryptoKey, publicaDoOutro: string, ctx: { casaId: string; dePublica: string; paraPublica: string }): Promise<CryptoKey> {
  let outra: CryptoKey
  try {
    outra = await subtle().importKey('raw', deBase64(publicaDoOutro) as BufferSource, CURVA, false, [])
  } catch {
    throw new ErroCofre('bloco_invalido')
  }
  const segredo = await subtle().deriveBits({ name: 'ECDH', public: outra }, privada, 256)
  const base = await subtle().importKey('raw', segredo, 'HKDF', false, ['deriveKey'])
  // Os dois lados entram na derivação: o envelope só abre entre este par de chaves, nesta casa.
  const info = textoParaBytes(`${INFO_ENVELOPE_CASA}|${ctx.casaId}|${ctx.dePublica}|${ctx.paraPublica}`)
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: info as BufferSource }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

// Envelopa a CK (em bytes) para uma pessoa. `eu` é quem está liberando (a sessão dele está aberta); `para` é quem recebe.
export async function selarChaveDaCasa(
  sessao: SessaoCofre,
  eu: Pick<PerfilCofre, 'chavePrivadaEnv' | 'chavePublica'>,
  para: { userId: string; chavePublica: string },
  casaId: string,
  chaveBytes: Uint8Array,
): Promise<string> {
  if (chaveBytes.length !== BYTES_CHAVE) throw new ErroCofre('bloco_invalido')
  const privada = await chavePrivadaDaPessoa(sessao, eu)
  const chave = await chaveDoEnvelope(privada, para.chavePublica, { casaId, dePublica: eu.chavePublica, paraPublica: para.chavePublica })
  return selar(chave, chaveBytes, aadChaveDaCasa(casaId, para.userId))
}

// Abre o envelope que a pessoa recebeu e devolve a CK em bytes (quem chama deve zerar os bytes depois de usar).
export async function abrirChaveDaCasa(
  sessao: SessaoCofre,
  eu: Pick<PerfilCofre, 'chavePrivadaEnv' | 'chavePublica'>,
  recebido: EnvelopeDaCasa,
  casaId: string,
  meuUserId: string,
): Promise<Uint8Array> {
  const privada = await chavePrivadaDaPessoa(sessao, eu)
  const chave = await chaveDoEnvelope(privada, recebido.dePublica, { casaId, dePublica: recebido.dePublica, paraPublica: eu.chavePublica })
  const bytes = await abrir(chave, recebido.envelope, aadChaveDaCasa(casaId, meuUserId))
  if (bytes.length !== BYTES_CHAVE) throw new ErroCofre('bloco_invalido')
  return bytes
}

// A CK como "sessão" de itens (mesma forma da sessão pessoal: cifrarItem e abrirItem aceitam as duas). Zera os bytes recebidos.
export async function sessaoDaCasa(chaveBytes: Uint8Array): Promise<SessaoCofre> {
  try {
    return { vk: await chaveAes(chaveBytes) }
  } finally {
    chaveBytes.fill(0)
  }
}
