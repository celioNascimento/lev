// Cotação do dólar pelo PTAX do Banco Central (API aberta Olinda). Sem chave e sem custo.
// Aqui só a regra de buscar e interpretar; a rede entra por `buscar`, para testar sem internet.

const BASE = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarDia'

// Quantos dias para trás tentar quando a data não tem cotação (fim de semana ou feriado).
const DIAS_PARA_TRAS = 5

export type Buscar = (endereco: string) => Promise<unknown>

const dataOlinda = (dia: string) => `${dia.slice(5, 7)}-${dia.slice(8, 10)}-${dia.slice(0, 4)}`

function diaAnterior(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export function enderecoPtax(dia: string): string {
  return `${BASE}(dataCotacao=@dataCotacao)?@dataCotacao='${dataOlinda(dia)}'&$top=1&$format=json`
}

function vendaDe(resposta: unknown): number | null {
  const lista = (resposta as { value?: unknown })?.value
  if (!Array.isArray(lista) || lista.length === 0) return null
  const venda = (lista[lista.length - 1] as { cotacaoVenda?: unknown })?.cotacaoVenda
  return typeof venda === 'number' && Number.isFinite(venda) && venda > 0 ? venda : null
}

// Cotação de venda do dólar (reais por US$ 1) no dia `AAAA-MM-DD`; sem cotação no dia, vale a do último dia útil anterior.
// Devolve null se não houver nenhuma nos últimos dias. Erro de rede ou de resposta LANÇA (quem chama decide; não se guarda falha).
export async function ptaxDolarVenda(dia: string, buscar: Buscar): Promise<number | null> {
  let atual = dia
  for (let i = 0; i <= DIAS_PARA_TRAS; i++) {
    const venda = vendaDe(await buscar(enderecoPtax(atual)))
    if (venda !== null) return venda
    atual = diaAnterior(atual)
  }
  return null
}
