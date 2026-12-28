// Conector do Claude, PR 1: limites por conexão. Regras puras; quem conta é o banco (PR 3), como no Muse (lib/muse/limite.ts),
// porque a Vercel não tem memória compartilhada entre chamadas.
// - Qualquer chamada: o mesmo limite por minuto da chave do Muse.
// - Pedidos: os mesmos limites do Muse (5 pendentes e 10 por hora), contados por conexão.
// - Escrita direta no Quadro: um teto por hora, para um erro do Claude não encher a lista da família.

export { PEDIDOS_POR_MINUTO as CHAMADAS_POR_MINUTO, SEGUNDOS_PARA_TENTAR_DE_NOVO, excedeuLimite as excedeuChamadasPorMinuto } from '@/lib/muse/limite'
export { LIMITE_PENDENTES, LIMITE_PEDIDOS_POR_HORA, VALIDADE_PEDIDO_HORAS, podeCriarPedido } from '@/lib/muse/agenda-pedidos'

export const ESCRITAS_DIRETAS_POR_HORA = 30
export const ERRO_ESCRITAS_DIRETAS = `Limite de ${ESCRITAS_DIRETAS_POR_HORA} mudanças no Quadro por hora atingido. Tente de novo mais tarde.`

// `naUltimaHora` = escritas diretas desta conexão na última hora, sem contar a atual. Número estranho recusa.
export function podeEscreverDireto(naUltimaHora: number): { ok: true } | { ok: false; erro: string } {
  if (!Number.isFinite(naUltimaHora) || naUltimaHora < 0) return { ok: false, erro: ERRO_ESCRITAS_DIRETAS }
  return naUltimaHora < ESCRITAS_DIRETAS_POR_HORA ? { ok: true } : { ok: false, erro: ERRO_ESCRITAS_DIRETAS }
}
