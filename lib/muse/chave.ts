// A chave pessoal do Muse (agente da Meta): gerar, conferir, validade e limite. Só regras puras.
// A chave inteira nunca é guardada: o banco só recebe o hash (SHA-256) e o prefixo que identifica a chave na lista.
// Os bytes aleatórios vêm de fora (o servidor usa crypto.randomBytes), para o teste ser repetível.

import { createHash, timingSafeEqual } from 'node:crypto'

// Começa assim para os detectores de segredo (GitHub, Vercel...) reconhecerem a chave se ela vazar.
export const INICIO_DA_CHAVE = 'lev_muse_'
export const BYTES_DA_CHAVE = 32
// Quantas letras do miolo aparecem na lista de chaves (junto do início fixo): "lev_muse_a1B2c3".
export const LETRAS_DO_PREFIXO = 6
export const VALIDADE_DIAS = 30
export const VALIDADE_TESTE_DIAS = 7
export const LIMITE_DE_CHAVES_ATIVAS = 2
export const MAX_NOME = 40
// O "último uso" só é regravado se passou este tempo.
export const INTERVALO_ULTIMO_USO_MS = 10 * 60 * 1000

export const ERRO_CHAVE_NOME = 'Dê um nome à chave (até 40 letras).'
export const ERRO_CHAVE_LIMITE = `Você já tem ${LIMITE_DE_CHAVES_ATIVAS} chaves do Muse ativas. Revogue uma antes de criar outra.`

// Controle (inclui quebra de linha) e marcas invisíveis que desenham a lista de forma estranha ou escondem texto.
export const INVISIVEIS = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g
// 32 bytes em base64url, sem preenchimento = 43 caracteres.
const FORMATO = /^lev_muse_[A-Za-z0-9_-]{43}$/

export type ChaveGerada = { chave: string; prefixo: string; hash: string }

export function hashDaChave(chave: string): string {
  return createHash('sha256').update(chave, 'utf8').digest('hex')
}

// `aleatorio` tem de ter exatamente 32 bytes vindos de um gerador seguro; qualquer outro tamanho é recusado.
export function gerarChave(aleatorio: Uint8Array): ChaveGerada {
  if (aleatorio.length !== BYTES_DA_CHAVE) throw new Error(`A chave precisa de ${BYTES_DA_CHAVE} bytes aleatórios.`)
  const miolo = Buffer.from(aleatorio).toString('base64url')
  const chave = `${INICIO_DA_CHAVE}${miolo}`
  return { chave, prefixo: `${INICIO_DA_CHAVE}${miolo.slice(0, LETRAS_DO_PREFIXO)}`, hash: hashDaChave(chave) }
}

export const formatoDeChaveValido = (valor: unknown): valor is string => typeof valor === 'string' && FORMATO.test(valor)

// Tira a chave do cabeçalho "Authorization: Bearer <chave>". Qualquer outra forma (sem Bearer, vazio, formato errado) = nulo.
export function chaveDoCabecalho(cabecalho: string | null | undefined): string | null {
  if (!cabecalho) return null
  const m = /^Bearer ([^\s]+)$/i.exec(cabecalho.trim())
  return m && formatoDeChaveValido(m[1]) ? m[1] : null
}

// Compara o hash guardado com o da chave recebida em tempo constante (não vaza, pelo tempo, quantas letras bateram).
export function hashConfere(guardado: string, recebida: string): boolean {
  const a = Buffer.from(guardado, 'hex')
  const b = Buffer.from(hashDaChave(recebida), 'hex')
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b)
}

export function validarNomeDaChave(nome: unknown): { ok: true; nome: string } | { ok: false; erro: string } {
  const limpo = typeof nome === 'string' ? nome.replace(INVISIVEIS, ' ').replace(/\s+/g, ' ').trim() : ''
  return !limpo || limpo.length > MAX_NOME ? { ok: false, erro: ERRO_CHAVE_NOME } : { ok: true, nome: limpo }
}

export function expiracaoDaChave(agora: Date, teste = false): Date {
  return new Date(agora.getTime() + (teste ? VALIDADE_TESTE_DIAS : VALIDADE_DIAS) * 24 * 60 * 60 * 1000)
}

export type ChaveGuardada = { expiraEm: string; revogadaEm: string | null }
export type EstadoDaChave = 'ativa' | 'revogada' | 'expirada'

// Data ilegível conta como expirada: na dúvida, a chave não abre.
export function estadoDaChave(c: ChaveGuardada, agora: Date): EstadoDaChave {
  if (c.revogadaEm) return 'revogada'
  const expira = new Date(c.expiraEm).getTime()
  return Number.isNaN(expira) || expira <= agora.getTime() ? 'expirada' : 'ativa'
}

export const contarAtivas = (chaves: readonly ChaveGuardada[], agora: Date): number => chaves.filter((c) => estadoDaChave(c, agora) === 'ativa').length

export function podeCriarChave(chaves: readonly ChaveGuardada[], agora: Date): { ok: true } | { ok: false; erro: string } {
  return contarAtivas(chaves, agora) >= LIMITE_DE_CHAVES_ATIVAS ? { ok: false, erro: ERRO_CHAVE_LIMITE } : { ok: true }
}

export const precisaGravarUso = (ultimoUsoEm: string | null, agora: Date): boolean => !ultimoUsoEm || Number.isNaN(new Date(ultimoUsoEm).getTime()) || agora.getTime() - new Date(ultimoUsoEm).getTime() >= INTERVALO_ULTIMO_USO_MS

// A pessoa que pode ter e usar chaves: só adulto, com segundo fator (aal2). Filho, tablet e sessão só com senha ficam de fora.
export const podeGerirChaves = (e: { papel: 'adulto' | 'filho' | 'quadro' | null; nivel: 'aal1' | 'aal2' | null }): boolean => e.papel === 'adulto' && e.nivel === 'aal2'

// Chave de teste (7 dias): só quando o servidor liga MUSE_CHAVE_DE_TESTE=sim, nunca por escolha da tela nem do pedido.
export const chaveDeTeste = (env: Record<string, string | undefined> = process.env): boolean => env.MUSE_CHAVE_DE_TESTE?.trim().toLowerCase() === 'sim'
