// Limite de pedidos do Muse por chave. Só regras puras: quem conta é o banco (muse_contar_pedido), porque a Vercel não tem memória compartilhada.

export const PEDIDOS_POR_MINUTO = 60
export const SEGUNDOS_PARA_TENTAR_DE_NOVO = 60

// `total` já inclui o pedido atual. O 60º ainda passa; o 61º é barrado.
export const excedeuLimite = (total: number): boolean => !Number.isFinite(total) || total > PEDIDOS_POR_MINUTO
