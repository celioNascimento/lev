// Regras puras da retenção automática (LGPD, PR 6). Sem React e sem banco.
//
// Os prazos moram AQUI e são passados à função `retencao_executar` do banco: um só lugar para mudar.
// Mudar um prazo de guarda é mudar a política de privacidade: confira o texto publicado e a versão dos documentos.

export type PrazosDeRetencao = {
  convitesDias: number
  codigosTabletDias: number
  cofreLixeiraDias: number
  tarefasConferidasDias: number
  pedidosDecididosDias: number
  textoPedidosDias: number
  provasDias: number
}

// Prazos aprovados pelo Célio em 04/12/2026 (os de prova ainda dependem da revisão do advogado).
export const PRAZOS_DE_RETENCAO: PrazosDeRetencao = {
  convitesDias: 90,
  codigosTabletDias: 90,
  cofreLixeiraDias: 30,
  tarefasConferidasDias: 90,
  pedidosDecididosDias: 365,
  textoPedidosDias: 90,
  // 5 anos (o mesmo do registro de incidente, Res. CD/ANPD nº 15/2024, art. 10).
  provasDias: 5 * 365 + 1,
}

// Variável de ambiente que libera o apagar de verdade. Sem ela (ou com outro valor), o cron só CONTA o que apagaria.
export const VARIAVEL_DE_RETENCAO = 'LEV_RETENCAO_APAGAR'
export const VALOR_QUE_LIBERA = 'sim'

export const retencaoApaga = (env: Record<string, string | undefined> = process.env): boolean => env[VARIAVEL_DE_RETENCAO] === VALOR_QUE_LIBERA

export type ContagensDeRetencao = {
  convites: number
  codigosTablet: number
  cofreLixeira: number
  tarefasConferidas: number
  pedidosDecididos: number
  textoPedidos: number
  provasExclusoes: number
  provasConsentimentos: number
  provasPedidos: number
}

export type ResultadoDeRetencao = { apagou: boolean; contagens: ContagensDeRetencao }

// Todo prazo precisa ser inteiro de pelo menos 1 dia (zero apagaria tudo o que já venceu hoje). Devolve o erro ou null.
export function validarPrazos(prazos: PrazosDeRetencao): string | null {
  for (const [nome, valor] of Object.entries(prazos)) {
    if (!Number.isInteger(valor) || valor < 1) return `Prazo inválido: ${nome}`
  }
  return null
}

export const totalDeLinhas = (c: ContagensDeRetencao): number => Object.values(c).reduce((soma, n) => soma + n, 0)
