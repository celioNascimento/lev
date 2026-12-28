import { headers } from 'next/headers'
import { baseDoLevia, documentoDoRecurso, emissorDoSupabase } from '@/lib/mcp/recurso'

// Documento do recurso protegido do conector (RFC 9728): diz ao Claude onde fazer login (o servidor OAuth do Supabase do Levia).
// Não tem dado de ninguém, por isso abre sem token. Ver docs/passagem-mcp.md.
export async function GET() {
  const h = await headers()
  const base = baseDoLevia(process.env, { host: h.get('x-forwarded-host') ?? h.get('host'), proto: h.get('x-forwarded-proto') })
  const emissor = emissorDoSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL)
  if (!base || !emissor) return Response.json({ erro: 'configuracao' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  return Response.json(documentoDoRecurso(base, emissor), { headers: { 'Cache-Control': 'public, max-age=300' } })
}
