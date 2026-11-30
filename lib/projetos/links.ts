import { validarValor, type Resultado } from '@/lib/financas/validar'

// Links de referência dentro de um item (ex.: dois modelos de piso). Texto em português; nada aqui fala com o banco.
// O preço é só referência: não entra no previsto do projeto. A pessoa pode marcar as opções que quer (`escolhido`,
// só vale com preço); a soma delas aparece à parte, ao lado do previsto (ver `orcamento.ts`).

export type LinkItem = { id: string; itemId: string; titulo: string; url: string; preco: number | null; escolhido: boolean }

// O que a pessoa digita numa linha de link (tudo texto, como vem do formulário).
export type LinhaLinkEntrada = { titulo: string; url: string; preco: string }

// Soma (em centavos, sem erro de ponto flutuante) das opções escolhidas. Só conta opção com preço.
export function somarOpcoesEscolhidas(links: readonly LinkItem[]): { valor: number; quantidade: number } {
  const escolhidas = links.filter((l) => l.escolhido && l.preco !== null)
  const centavos = escolhidas.reduce((soma, l) => soma + Math.round((l.preco ?? 0) * 100), 0)
  return { valor: centavos / 100, quantidade: escolhidas.length }
}

export const MAX_LINKS_POR_ITEM = 20
export const MAX_LINKS_POR_ENVIO = 10
export const LINK_VAZIO: LinhaLinkEntrada = { titulo: '', url: '', preco: '' }

export const linhaVazia = (l: LinhaLinkEntrada): boolean => l.titulo.trim() === '' && l.url.trim() === '' && l.preco.trim() === ''

// Só endereços http e https servem. Sem esquema ("loja.com/piso"), assume https. Qualquer outro esquema
// (javascript:, data:, file:...) é recusado.
export function normalizarEndereco(texto: unknown): Resultado<string> {
  if (typeof texto !== 'string' || texto.trim() === '') return { ok: false, erro: 'Cole o endereço do link.' }
  let t = texto.trim()
  if (/\s/.test(t)) return { ok: false, erro: 'O endereço não pode ter espaços.' }
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t}`
  let u: URL
  try {
    u = new URL(t)
  } catch {
    return { ok: false, erro: 'Esse endereço não parece um link válido.' }
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, erro: 'Use um link que comece com http ou https.' }
  if (!u.hostname.includes('.')) return { ok: false, erro: 'Esse endereço não parece um link válido.' }
  if (t.length > 500) return { ok: false, erro: 'O endereço pode ter até 500 letras.' }
  return { ok: true, valor: t }
}

export type LinkValido = { titulo: string; url: string; preco: number | null }

export function validarLinhaLink(l: { titulo: unknown; url: unknown; preco?: unknown }): Resultado<LinkValido> {
  const titulo = typeof l.titulo === 'string' ? l.titulo.replace(/\s+/g, ' ').trim() : ''
  if (titulo === '') return { ok: false, erro: 'Escreva um título para o link.' }
  if (titulo.length > 80) return { ok: false, erro: 'O título do link pode ter até 80 letras.' }
  const url = normalizarEndereco(l.url)
  if (!url.ok) return url
  const vazio = l.preco === undefined || l.preco === null || (typeof l.preco === 'string' && l.preco.trim() === '')
  if (vazio) return { ok: true, valor: { titulo, url: url.valor, preco: null } }
  const preco = validarValor(l.preco)
  if (!preco.ok) return preco
  return { ok: true, valor: { titulo, url: url.valor, preco: preco.valor } }
}

// Só mostra como link clicável o que é http ou https (defesa a mais na hora de desenhar).
export const enderecoSeguro = (url: string): boolean => /^https?:\/\/\S+$/i.test(url)
