import type { ConfigFatura } from './fatura'
import { gastosDaCategoria, type GastoDaCategoria } from './gastos-categoria'
import { montarPrevisao, type ParcelaPrevista } from './previsao'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// De onde vem o valor previsto de UMA categoria num mês futuro: as parcelas que chegam, as compras do cartão
// que já foram feitas para aquela fatura e a média estimada. Função pura; usa a mesma conta de `montarPrevisao`,
// então os três pedaços sempre somam o total que aparece na lista.

const centavos = (n: number) => Math.round(n * 100) / 100

export type OrigemPrevista = {
  mes: string
  grupo: string
  total: number
  parcelas: ParcelaPrevista[]
  totalParcelas: number
  comprasFeitas: GastoDaCategoria[] // compras do cartão já lançadas na fatura deste mês (maiores primeiro)
  totalComprasFeitas: number
  mediaConta: number // estimativa do que deve sair da conta
  mediaCartao: number // estimativa do que ainda deve entrar na fatura
  mesesNaMedia: string[]
}

export function origemDaCategoria(
  transacoes: TransacaoBruta[],
  mes: string,
  hoje: string,
  grupo: string,
  regras: RegraUsuario[] = [],
  caixa?: ConfigFatura,
): OrigemPrevista {
  const previsao = montarPrevisao(transacoes, mes, hoje, regras, null, caixa)
  const linha = previsao.porGrupo.find((l) => l.grupo === grupo)
  const parcelas = previsao.parcelas.filter((p) => p.grupo === grupo)
  // Sem as datas do cartão não há como saber a que fatura uma compra pertence (mesma regra da previsão).
  const feitas = caixa ? gastosDaCategoria(transacoes.filter((t) => t.contaTipo === 'CREDIT'), mes, grupo, regras, caixa) : null
  return {
    mes,
    grupo,
    total: linha?.total ?? 0,
    parcelas,
    totalParcelas: centavos(parcelas.reduce((s, p) => s + p.valor, 0)),
    comprasFeitas: feitas?.gastos ?? [],
    totalComprasFeitas: feitas?.total ?? 0,
    mediaConta: linha?.mediaConta ?? 0,
    mediaCartao: linha?.mediaCartao ?? 0,
    mesesNaMedia: previsao.mesesNaMedia,
  }
}
