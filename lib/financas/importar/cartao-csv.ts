import { lerCsv } from './csv'
import type { LeituraArquivo } from './tipos'

// Fatura do cartão Nubank: date,title,amount (aaaa-mm-dd, "6,40", pagamento "- 1.937,70"). Não traz identificador.

const DATA = /^\d{4}-\d{2}-\d{2}$/

export function valorBrasileiro(s: string): number | null {
  const limpo = s.replace(/\s/g, '').replace(/\./g, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(limpo)) return null
  return Math.round(Number(limpo) * 100) / 100
}

export const ehPagamentoRecebido = (titulo: string) => titulo.trim().toLowerCase().startsWith('pagamento recebido')

// Mês da fatura (vencimento) que o nome do arquivo informa: "Nubank_2026-11-07.csv" -> "2026-11".
export function mesDaFaturaNoNome(nome: string): string | null {
  const m = /(\d{4})-(0[1-9]|1[0-2])-\d{2}/.exec(nome)
  return m ? `${m[1]}-${m[2]}` : null
}

export function lerCartaoCsv(texto: string): LeituraArquivo {
  const [cabecalho, ...corpo] = lerCsv(texto)
  const r: LeituraArquivo = { linhas: [], ignoradas: 0, invalidas: [] }
  if (!cabecalho || cabecalho[0]?.trim() !== 'date' || cabecalho[2]?.trim() !== 'amount') {
    r.invalidas.push('Cabeçalho não reconhecido (esperado: date,title,amount)')
    return r
  }
  for (const c of corpo) {
    const data = (c[0] ?? '').trim()
    const titulo = (c[1] ?? '').trim()
    const valor = valorBrasileiro(c[2] ?? '')
    if (!DATA.test(data) || valor === null || !titulo) {
      r.invalidas.push(c.join(','))
      continue
    }
    if (ehPagamentoRecebido(titulo)) {
      r.ignoradas++
      continue
    }
    r.linhas.push({ data, valor, descricao: titulo, idExterno: null })
  }
  return r
}
