import { ehPagamentoRecebido } from './cartao-csv'
import type { LeituraArquivo } from './tipos'

// OFX do cartão Nubank. No cartão o OFX manda compra negativa; o Levia usa a convenção do Pluggy (compra positiva).

const tag = (bloco: string, nome: string) => new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i').exec(bloco)?.[1]?.trim() ?? ''

export function lerOfx(texto: string): LeituraArquivo {
  const r: LeituraArquivo = { linhas: [], ignoradas: 0, invalidas: [] }
  if (!/<OFX>/i.test(texto)) {
    r.invalidas.push('Não parece um arquivo OFX')
    return r
  }
  const cartao = /<CREDITCARDMSGSRSV1>/i.test(texto)
  for (const m of texto.matchAll(/<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi)) {
    const bloco = m[1]
    const dia = /^(\d{4})(\d{2})(\d{2})/.exec(tag(bloco, 'DTPOSTED'))
    const valor = Number(tag(bloco, 'TRNAMT'))
    const memo = tag(bloco, 'MEMO') || tag(bloco, 'NAME')
    if (!dia || !Number.isFinite(valor) || !memo) {
      r.invalidas.push(bloco.trim().replace(/\s+/g, ' '))
      continue
    }
    if (cartao && ehPagamentoRecebido(memo)) {
      r.ignoradas++
      continue
    }
    const v = Math.round((cartao ? -valor : valor) * 100) / 100
    r.linhas.push({ data: `${dia[1]}-${dia[2]}-${dia[3]}`, valor: v, descricao: memo, idExterno: tag(bloco, 'FITID') || null })
  }
  return r
}
