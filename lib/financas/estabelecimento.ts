import { normalizarTexto } from './classificar'
import { contemTrecho, trechoGenerico } from './trecho'
import type { TransacaoBruta } from './tipos'

// Descobre "quem é" o estabelecimento a partir da descrição do extrato, para sugerir a regra
// "todas as compras iguais". É só uma sugestão: a pessoa pode editar o trecho antes de confirmar.

const GENERICO = /^(transferencia|pix|compra|pagamento|debito|credito|enviada|recebida)\b/
const PORTAL = /^(zp|mp|pg|ifd|ec|sp|pag)\s*\*\s*/
const MAX_PALAVRAS = 3

export function sugerirTrecho(descricao: string): string {
  const base = normalizarTexto(descricao)
  // Extratos de Pix vêm como "Transferência enviada pelo Pix|NOME" ou "... Pix - NOME - •••.123.456-78 - BANCO".
  const partes = base.split(/\s*\|\s*|\s+[-–]\s+/).map((p) => p.trim()).filter(Boolean)
  const candidata = partes.find((p) => !GENERICO.test(p) && !/\d{3}\.?\d{3}/.test(p)) ?? partes[0] ?? base

  const palavras = candidata
    .replace(PORTAL, '')
    .replace(/\s*\d{1,2}\/\d{1,2}\s*$/, '') // parcela "2/5"
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((p) => p && !/^\d+$/.test(p) && !(/\d/.test(p) && p.length >= 4))

  const trecho = palavras.slice(0, MAX_PALAVRAS).join(' ')
  // Só texto genérico ("compra no debito"): melhor não sugerir nada do que casar com tudo.
  if (/[a-z]/.test(trecho) && trechoGenerico(trecho)) return ''
  return trecho || candidata.replace(/\s+/g, ' ').trim()
}

// Quantas compras seriam afetadas por uma regra com este trecho (para a pergunta de confirmação).
export function contarIguais(transacoes: Pick<TransacaoBruta, 'id' | 'descricao'>[], trecho: string): number {
  if (trechoGenerico(trecho)) return 0
  return transacoes.filter((t) => contemTrecho(t.descricao, trecho)).length
}
