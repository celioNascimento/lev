import { GRUPO_OUTROS, ehEmProcessamento } from './categorias'
import { classificar } from './classificar'
import { mesDoCaixa, type ConfigFatura } from './fatura'
import type { LinhaGrupo, RegraUsuario, ResumoMes, TransacaoBruta } from './tipos'

const centavos = (n: number) => Math.round(n * 100) / 100

export function resumoDoMes(
  transacoes: TransacaoBruta[],
  mes: string,
  regras: RegraUsuario[] = [],
  // Visão "pelo caixa": a compra no cartão conta no mês em que a fatura vence, não no da compra.
  caixa?: ConfigFatura,
): ResumoMes {
  let entrou = 0
  let gastou = 0
  let veio = 0
  let foi = 0
  let ignoradas = 0
  const grupos = new Map<string, LinhaGrupo>()
  const paraRevisar: string[] = []

  for (const t of transacoes) {
    const c = classificar(t, regras)
    const mesDaTransacao = caixa && t.contaTipo === 'CREDIT' ? mesDoCaixa(t.data, caixa, t.faturaMes) : c.mes
    if (mesDaTransacao !== mes) continue

    if (c.natureza === 'entrada') {
      entrou += c.fluxo
      continue
    }
    if (c.natureza === 'transferencia_propria') {
      if (c.fluxo > 0) veio += c.fluxo
      else foi -= c.fluxo
      continue
    }
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') {
      ignoradas += 1
      continue
    }

    // Gasto soma como positivo; estorno abate do mesmo grupo.
    const linha = grupos.get(c.grupo) ?? { grupo: c.grupo, total: 0, quantidade: 0 }
    linha.total -= c.fluxo
    linha.quantidade += 1
    grupos.set(c.grupo, linha)
    gastou -= c.fluxo
    if (c.grupo === GRUPO_OUTROS && !c.porRegra) paraRevisar.push(c.id)
  }

  const porGrupo = [...grupos.values()]
    .map((g) => ({ ...g, total: centavos(g.total) }))
    // Maior primeiro; "Em processamento" sempre por último, qualquer que seja o valor.
    .sort((a, b) => Number(ehEmProcessamento(a.grupo)) - Number(ehEmProcessamento(b.grupo)) || b.total - a.total)

  return {
    mes,
    entrou: centavos(entrou),
    gastou: centavos(gastou),
    veioDeOutraConta: centavos(veio),
    foiParaOutraConta: centavos(foi),
    transferenciasLiquido: centavos(veio - foi),
    sobrou: centavos(entrou + veio - foi - gastou),
    sobrouSemTransferencias: centavos(entrou - gastou),
    porGrupo,
    paraRevisar,
    ignoradas,
  }
}
