import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { FICHA_VAZIA_SENSIVEL, type FichaSensivel } from './ficha-filho'

// Cifra da parte sensível da ficha da criança (AES-256-GCM, no servidor).
// As chaves vêm só de variável de ambiente (FICHA_FILHO_CHAVES) e NUNCA entram em código, log, erro ou chat.
// Formato da variável: "1:<base64 de 32 bytes>,2:<base64 de 32 bytes>". A de número MAIOR cifra; as outras só abrem (rotação sem perder dados).
// O texto cifrado fica preso à criança e à família (dado adicional autenticado): copiar o bloco para outra linha não abre.

export const VARIAVEL_DAS_CHAVES = 'FICHA_FILHO_CHAVES'

export type CodigoErroFicha = 'chave_ausente' | 'chave_invalida' | 'chave_desconhecida' | 'bloco_invalido'
export class ErroFicha extends Error {
  constructor(public readonly codigo: CodigoErroFicha) {
    super(codigo)
    this.name = 'ErroFicha'
  }
}

export type ChavesDaFicha = { atual: number; porVersao: Map<number, Buffer> }
export type ContextoDaFicha = { casaId: string; filhoId: string }
export type Cifrado = { versao: number; texto: string }

export function lerChavesDaFicha(env: Record<string, string | undefined> = process.env): ChavesDaFicha {
  const bruto = env[VARIAVEL_DAS_CHAVES]
  if (!bruto || bruto.trim() === '') throw new ErroFicha('chave_ausente')
  const porVersao = new Map<number, Buffer>()
  for (const parte of bruto.split(',')) {
    const m = /^\s*(\d{1,6}):([A-Za-z0-9+/_-]+={0,2})\s*$/.exec(parte)
    if (!m) throw new ErroFicha('chave_invalida')
    const versao = Number(m[1])
    const chave = Buffer.from(m[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64')
    if (versao < 1 || chave.length !== 32 || porVersao.has(versao)) throw new ErroFicha('chave_invalida')
    porVersao.set(versao, chave)
  }
  return { atual: Math.max(...porVersao.keys()), porVersao }
}

const aad = (c: ContextoDaFicha, versao: number) => Buffer.from(`ficha-filho|${c.casaId}|${c.filhoId}|${versao}`, 'utf8')
const b64 = (b: Buffer) => b.toString('base64url')

export function cifrarSensivel(chaves: ChavesDaFicha, dados: FichaSensivel, ctx: ContextoDaFicha): Cifrado {
  const chave = chaves.porVersao.get(chaves.atual)
  if (!chave) throw new ErroFicha('chave_desconhecida')
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', chave, iv)
  c.setAAD(aad(ctx, chaves.atual))
  const corpo = Buffer.concat([c.update(JSON.stringify(dados), 'utf8'), c.final(), c.getAuthTag()])
  return { versao: chaves.atual, texto: `${b64(iv)}.${b64(corpo)}` }
}

const ESCALAR = ['localNascimento', 'tipoSanguineo', 'alergias', 'plano', 'pediatra', 'memorias'] as const

export function abrirSensivel(chaves: ChavesDaFicha, cifrado: Cifrado, ctx: ContextoDaFicha): FichaSensivel {
  const chave = chaves.porVersao.get(cifrado.versao)
  if (!chave) throw new ErroFicha('chave_desconhecida')
  const partes = cifrado.texto.split('.')
  if (partes.length !== 2) throw new ErroFicha('bloco_invalido')
  try {
    const iv = Buffer.from(partes[0], 'base64url')
    const corpo = Buffer.from(partes[1], 'base64url')
    if (iv.length !== 12 || corpo.length < 17) throw new ErroFicha('bloco_invalido')
    const d = createDecipheriv('aes-256-gcm', chave, iv)
    d.setAAD(aad(ctx, cifrado.versao))
    d.setAuthTag(corpo.subarray(corpo.length - 16))
    const claro = Buffer.concat([d.update(corpo.subarray(0, corpo.length - 16)), d.final()]).toString('utf8')
    const obj = JSON.parse(claro) as Record<string, unknown>
    const saida: FichaSensivel = { ...FICHA_VAZIA_SENSIVEL }
    for (const k of ESCALAR) {
      const v = obj[k]
      if (typeof v === 'string') (saida as Record<string, string | null>)[k] = v
    }
    return saida
  } catch {
    // Adulterado, de outra linha ou chave errada: a mesma resposta, sem detalhe.
    throw new ErroFicha('bloco_invalido')
  }
}

// Há bloco gravado com chave antiga? (para uma rotina de recifrar depois de trocar a chave)
export const precisaRecifrar = (versaoDoBloco: number, chaves: ChavesDaFicha): boolean => versaoDoBloco !== chaves.atual
