// Os tipos e constantes do perfil do cofre, num arquivo leve (sem a biblioteca de criptografia): o servidor também os usa para conferir o formato.

export const FORMATO = 1

export type ParamsKdf = { alg: 'argon2id'; m: number; t: number; p: number }
// 64 MiB, 3 voltas, 1 fio: roda em um segundo ou dois no celular e encarece muito o ataque offline.
export const KDF_PADRAO: ParamsKdf = { alg: 'argon2id', m: 65536, t: 3, p: 1 }

// O que vai para o banco (tudo base64 ou texto cifrado). Nada aqui permite abrir o cofre sem a mestra ou a chave de recuperação.
export type PerfilCofre = {
  formato: number
  kdf: ParamsKdf
  salt: string
  vkMestra: string
  vkRecuperacao: string
  chavePublica: string
  chavePrivadaEnv: string
}
