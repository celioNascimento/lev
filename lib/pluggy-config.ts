// Leitura das variáveis do Pluggy. SEGREDOS: só para código de servidor.
// Nunca importe este arquivo em componentes de cliente nem use prefixo NEXT_PUBLIC_.
// Falha dizendo só o NOME das variáveis que faltam, nunca os valores.

export type ConfigPluggy = {
  clientId: string
  clientSecret: string
  itemId: string // a primeira conexão (compatível com o que já existia)
  itemIds: string[] // todas as conexões da casa, uma por banco
}

export function lerConfigPluggy(
  env: Record<string, string | undefined> = process.env,
): ConfigPluggy {
  const clientId = env.PLUGGY_CLIENT_ID?.trim()
  const clientSecret = env.PLUGGY_CLIENT_SECRET?.trim()
  // Um banco: PLUGGY_ITEM_ID. Vários: PLUGGY_ITEM_IDS, separados por vírgula (vale também o PLUGGY_ITEM_ID, sem repetir).
  const itemIds = [...new Set([...(env.PLUGGY_ITEM_ID ?? '').split(','), ...(env.PLUGGY_ITEM_IDS ?? '').split(',')].map((i) => i.trim()).filter(Boolean))]
  const itemId = itemIds[0]

  const faltando = [
    !clientId && 'PLUGGY_CLIENT_ID',
    !clientSecret && 'PLUGGY_CLIENT_SECRET',
    !itemId && 'PLUGGY_ITEM_ID (ou PLUGGY_ITEM_IDS)',
  ].filter(Boolean)

  if (!clientId || !clientSecret || !itemId) {
    throw new Error(`Faltam variáveis do Pluggy: ${faltando.join(', ')}. Veja .env.example.`)
  }
  return { clientId, clientSecret, itemId, itemIds }
}
