import { lerCsv } from './csv'
import type { LeituraArquivo } from './tipos'

// Extrato da conta Nubank: Data,Valor,Identificador,Descrição (dd/mm/aaaa, ponto decimal, valor com sinal).

const DATA = /^(\d{2})\/(\d{2})\/(\d{4})$/

export function lerContaCsv(texto: string): LeituraArquivo {
  const [cabecalho, ...corpo] = lerCsv(texto)
  const r: LeituraArquivo = { linhas: [], ignoradas: 0, invalidas: [] }
  if (!cabecalho || cabecalho[0]?.trim() !== 'Data' || cabecalho[1]?.trim() !== 'Valor') {
    r.invalidas.push('Cabeçalho não reconhecido (esperado: Data,Valor,Identificador,Descrição)')
    return r
  }
  for (const c of corpo) {
    const m = DATA.exec((c[0] ?? '').trim())
    const valor = Number((c[1] ?? '').trim())
    const descricao = (c[3] ?? '').trim()
    if (!m || !Number.isFinite(valor) || (c[1] ?? '').trim() === '' || !descricao) {
      r.invalidas.push(c.join(','))
      continue
    }
    r.linhas.push({
      data: `${m[3]}-${m[2]}-${m[1]}`,
      valor: Math.round(valor * 100) / 100,
      descricao,
      idExterno: (c[2] ?? '').trim() || null,
    })
  }
  return r
}
