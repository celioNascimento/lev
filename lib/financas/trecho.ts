// Comparação de "compras iguais": um trecho só casa quando aparece como palavra(s) inteira(s) na
// descrição (sem diferenciar caixa, acento ou pontuação). Sem dependências, para ser usado por
// classificar.ts e por estabelecimento.ts sem import circular.

export function palavrasDe(texto: string): string[] {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

export function contemTrecho(descricao: string, trecho: string): boolean {
  const alvo = palavrasDe(trecho)
  if (alvo.length === 0) return false
  return ` ${palavrasDe(descricao).join(' ')} `.includes(` ${alvo.join(' ')} `)
}

// Palavras que aparecem em quase todo extrato e não dizem "quem" é o estabelecimento.
const VAZIAS = new Set([
  'transferencia', 'transf', 'enviada', 'enviado', 'recebida', 'recebido', 'pelo', 'pela', 'pix',
  'compra', 'no', 'na', 'em', 'de', 'da', 'do', 'debito', 'credito', 'pagamento', 'pgto', 'pag',
  'fatura', 'saque', 'deposito', 'tarifa', 'boleto', 'ted', 'doc', 'cartao',
])

// Um trecho feito só dessas palavras (ou só de números) casaria com compras de lugares diferentes.
export function trechoGenerico(trecho: string): boolean {
  const palavras = palavrasDe(trecho)
  return palavras.length === 0 || palavras.every((p) => VAZIAS.has(p) || /^\d+$/.test(p))
}
