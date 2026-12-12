import { documentoOpenApi } from '@/lib/muse/openapi'

// O documento OpenAPI da integração. Não tem dado de ninguém, então abre sem chave. O endereço vem do pedido (ou de MUSE_URL_PUBLICA, se existir).
export function GET(request: Request) {
  const base = process.env.MUSE_URL_PUBLICA?.trim().replace(/\/$/, '') || new URL(request.url).origin
  return Response.json(documentoOpenApi(base), { headers: { 'Cache-Control': 'public, max-age=300' } })
}
