import { lerCartaoCsv, mesDaFaturaNoNome } from './cartao-csv'
import { lerContaCsv } from './conta-csv'
import { separarNovas, type Existente } from './duplicadas'
import { lerOfx } from './ofx'
import { inferirTitular, sugerirCategoria } from './sugerir'
import type { LeituraArquivo, LinhaImportada } from './tipos'

// Do texto do arquivo até a prévia que a pessoa confere antes de gravar. Só regras: sem banco, sem rede, sem React.

export type TipoConta = 'BANK' | 'CREDIT'
export type Formato = 'conta-csv' | 'cartao-csv' | 'ofx-conta' | 'ofx-cartao'

export type Arquivo = { nome: string; texto: string }

export type LinhaPreparada = LinhaImportada & {
  // Categoria do Pluggy (em inglês) sugerida pelas palavras; null = "Para revisar".
  categoria: string | null
  // Entrada grande de você mesmo (ex.: salário de outro banco): vira renda do mês.
  renda: boolean
}

export type MesDaPrevia = { mes: string; quantidade: number; total: number }

export type PreviaArquivo = {
  nome: string
  formato: Formato | null
  // Por que o arquivo não pôde ser lido (formato desconhecido, conta errada...). Com erro, não há linhas.
  erro: string | null
  novas: LinhaPreparada[]
  repetidas: number
  ignoradas: number
  invalidas: string[]
  porMes: MesDaPrevia[]
  rendas: number
  // Só cartão: mês da fatura (vencimento) lido do nome do arquivo; a pessoa pode trocar na prévia.
  mesFatura: string | null
}

const arredondar = (n: number) => Math.round(n * 100) / 100

export function detectarFormato(texto: string): Formato | null {
  if (/<OFX>/i.test(texto)) return /<CREDITCARDMSGSRSV1>/i.test(texto) ? 'ofx-cartao' : 'ofx-conta'
  const primeira = texto.replace(/^﻿/, '').split(/\r?\n/, 1)[0]?.trim().toLowerCase() ?? ''
  if (primeira.startsWith('data,valor')) return 'conta-csv'
  if (primeira.startsWith('date,title')) return 'cartao-csv'
  return null
}

const doTipo = (f: Formato): TipoConta => (f === 'conta-csv' || f === 'ofx-conta' ? 'BANK' : 'CREDIT')

function ler(formato: Formato, texto: string): LeituraArquivo {
  if (formato === 'conta-csv') return lerContaCsv(texto.replace(/^﻿/, ''))
  if (formato === 'cartao-csv') return lerCartaoCsv(texto.replace(/^﻿/, ''))
  return lerOfx(texto)
}

function totaisPorMes(linhas: LinhaPreparada[]): MesDaPrevia[] {
  const mapa = new Map<string, MesDaPrevia>()
  for (const l of linhas) {
    const mes = l.data.slice(0, 7)
    const m = mapa.get(mes) ?? { mes, quantidade: 0, total: 0 }
    m.quantidade++
    m.total = arredondar(m.total + l.valor)
    mapa.set(mes, m)
  }
  return [...mapa.values()].sort((a, b) => a.mes.localeCompare(b.mes))
}

const vazia = (nome: string, formato: Formato | null, erro: string | null): PreviaArquivo => ({
  nome, formato, erro, novas: [], repetidas: 0, ignoradas: 0, invalidas: [], porMes: [], rendas: 0, mesFatura: null,
})

// Lê todos os arquivos escolhidos para UMA conta de destino. `existentes` são as movimentações que a conta já tem.
// Cada arquivo só enxerga o que já existia e o que os arquivos ANTERIORES da lista trariam: assim, um arquivo
// repetido (ou dois extratos que se sobrepõem) não duplica nada.
export function prepararArquivos(arquivos: Arquivo[], tipoConta: TipoConta, existentes: Existente[]): PreviaArquivo[] {
  const lidos = arquivos.map((a) => {
    const formato = detectarFormato(a.texto)
    return { a, formato, leitura: formato && doTipo(formato) === tipoConta ? ler(formato, a.texto) : null }
  })
  // O seu nome vem dos Pix recebidos de todos os extratos juntos (um arquivo pequeno sozinho pode não bastar).
  const titular = tipoConta === 'BANK' ? inferirTitular(lidos.flatMap((l) => l.leitura?.linhas ?? [])) : null
  const pool: Existente[] = [...existentes]
  const tolerancia = tipoConta === 'CREDIT' ? 1 : 0

  return lidos.map(({ a, formato, leitura }) => {
    if (!formato) return vazia(a.nome, null, 'Não reconheci esse arquivo. Use o CSV ou o OFX baixado do Nubank.')
    if (!leitura) {
      return vazia(a.nome, formato, tipoConta === 'BANK' ? 'Esse arquivo é de cartão, mas a conta escolhida é corrente.' : 'Esse arquivo é de conta corrente, mas a conta escolhida é cartão.')
    }
    const { novas, repetidas } = separarNovas(leitura.linhas, pool, tolerancia)
    pool.push(...novas.map((l) => ({ data: l.data, valor: l.valor, idExterno: l.idExterno })))
    const preparadas: LinhaPreparada[] = novas.map((l) => {
      const s = sugerirCategoria(l, tipoConta, titular)
      return { ...l, categoria: s.categoria, renda: s.renda }
    })
    return {
      nome: a.nome,
      formato,
      erro: null,
      novas: preparadas,
      repetidas: repetidas.length,
      ignoradas: leitura.ignoradas,
      invalidas: leitura.invalidas,
      porMes: totaisPorMes(preparadas),
      rendas: preparadas.filter((l) => l.renda).length,
      mesFatura: tipoConta === 'CREDIT' ? mesDaFaturaNoNome(a.nome) : null,
    }
  })
}
