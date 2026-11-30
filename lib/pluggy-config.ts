// Leitura das variáveis do Pluggy. SEGREDOS: só para código de servidor.
// Nunca importe este arquivo em componentes de cliente nem use prefixo NEXT_PUBLIC_.
// Falha dizendo só o NOME das variáveis que faltam, nunca os valores.

export type CredenciaisPluggy = {
  clientId: string
  clientSecret: string
}

export type ConfigPluggy = CredenciaisPluggy & {
  itemId: string // a primeira conexão (compatível com o que já existia)
  itemIds: string[] // todas as conexões da casa, uma por banco
}

// Só as credenciais, sem exigir nenhuma conexão: serve para conectar um banco novo pelo app.
export function lerCredenciaisPluggy(env: Record<string, string | undefined> = process.env): CredenciaisPluggy {
  const clientId = env.PLUGGY_CLIENT_ID?.trim()
  const clientSecret = env.PLUGGY_CLIENT_SECRET?.trim()
  const faltando = [!clientId && 'PLUGGY_CLIENT_ID', !clientSecret && 'PLUGGY_CLIENT_SECRET'].filter(Boolean)
  if (!clientId || !clientSecret) throw new Error(`Faltam variáveis do Pluggy: ${faltando.join(', ')}. Veja .env.example.`)
  return { clientId, clientSecret }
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

// Ids de conexão das variáveis da Vercel (PLUGGY_ITEM_ID e PLUGGY_ITEM_IDS), sem exigir as credenciais.
export function itemIdsDaVercel(env: Record<string, string | undefined> = process.env): string[] {
  return juntarItemIds(
    (env.PLUGGY_ITEM_ID ?? '').split(','),
    (env.PLUGGY_ITEM_IDS ?? '').split(','),
  )
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const itemIdValido = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

// Endereço do dashboard do Pluggy onde a pessoa conecta o banco (variável PLUGGY_DASHBOARD_URL, sem segredos).
// Só aceita https://dashboard.pluggy.ai/...; tira o ?itemId=... e qualquer #. Nulo se faltar ou não for válido.
export function lerEnderecoDashboard(env: Record<string, string | undefined> = process.env): string | null {
  const bruto = env.PLUGGY_DASHBOARD_URL?.trim()
  if (!bruto) return null
  try {
    const url = new URL(bruto)
    if (url.protocol !== 'https:' || url.hostname !== 'dashboard.pluggy.ai') return null
    return `${url.origin}${url.pathname}`
  } catch {
    return null
  }
}

// A pessoa pode colar só o id ou o endereço inteiro da página (com ?itemId=...): devolve o texto do id.
export function extrairItemId(texto: string): string {
  const doEndereco = /[?&]itemId=([0-9a-f-]{36})/i.exec(texto)
  return (doEndereco ? doEndereco[1] : texto).trim()
}

// Junta as conexões das variáveis da Vercel com as guardadas pelo app, sem repetir.
// As das variáveis vêm primeiro, para a posição de cada uma no resultado do cron não mudar.
export function juntarItemIds(daVercel: string[], guardados: string[]): string[] {
  return [...new Set([...daVercel, ...guardados].map((i) => i.trim()).filter(Boolean))]
}
