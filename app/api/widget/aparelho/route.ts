import { criarClienteAdmin } from '@/lib/supabase/admin'
import { ERRO_APARELHO_FALHA } from '@/lib/widget/aparelhos'
import { extrairBearer } from '@/lib/widget/requisicao'
import { aparelhoEstaAtivo, desconectarEsteAparelho, registrarAparelho } from '@/services/aparelhos-widget'
import { criarAparelhosRepo } from '@/services/aparelhos-widget-repo'
import { criarPushWidgetRepo, registrarTokenDoPush } from '@/services/widget-push'
import { conferirLoginDoWidget, criarClienteDoToken } from '@/services/widget'

// O aparelho do widget se apresenta aqui: POST registra (nome + modelo) logo depois do pareamento; PATCH guarda (ou tira, com null) o
// token do push silencioso (FCM); DELETE desconecta este aparelho.
// Não usa cookies: o widget manda o token da sessão própria dele em "Authorization: Bearer <token>". Esta rota passa direto pela
// barreira de login do app (ver rotaComSegredoProprio) e confere tudo por conta própria, como o /api/widget.

export const maxDuration = 30

const SEM_CACHE = { 'Cache-Control': 'no-store' }
const LIMITE_DO_CORPO = 2000

const dependencias = () => {
  const repo = criarAparelhosRepo(criarClienteAdmin())
  return { repo, dep: { criarClienteDoToken, agora: () => new Date(), aparelhoAtivo: (s: string | null, a: Date) => aparelhoEstaAtivo(repo, s, a) } }
}

const recusar = (erro: 'sem-login' | 'acesso-bloqueado' | 'aparelho-desconectado') =>
  Response.json({ erro }, { status: erro === 'sem-login' ? 401 : 403, headers: SEM_CACHE })

async function lerCorpo(request: Request): Promise<{ nome?: unknown; modelo?: unknown }> {
  try {
    const texto = await request.text()
    if (texto.length > LIMITE_DO_CORPO) return {}
    const json: unknown = JSON.parse(texto)
    return json && typeof json === 'object' ? (json as { nome?: unknown; modelo?: unknown }) : {}
  } catch {
    return {}
  }
}

export async function POST(request: Request) {
  const token = extrairBearer(request.headers.get('authorization'))
  if (!token) return Response.json({ erro: 'sem-login' }, { status: 401, headers: SEM_CACHE })
  try {
    const { repo, dep } = dependencias()
    // Ainda não há registro: confere só o token e a conta (não exige o aparelho).
    const login = await conferirLoginDoWidget(token, dep, false)
    if (!login.ok) return recusar(login.erro)
    const r = await registrarAparelho(repo, login.usuario.id, login.sessaoId, await lerCorpo(request), new Date())
    if (r.ok) return Response.json({ ok: true, avisos: r.avisos }, { headers: SEM_CACHE })
    const status = r.motivo === 'limite' ? 409 : r.motivo === 'sessao' ? 403 : 400
    return Response.json({ ok: false, motivo: r.motivo, erro: r.erro }, { status, headers: SEM_CACHE })
  } catch (e) {
    // Só o texto vai para o log, nunca o token nem o corpo.
    console.error('Falha ao registrar o aparelho do widget:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: ERRO_APARELHO_FALHA }, { status: 500, headers: SEM_CACHE })
  }
}

export async function DELETE(request: Request) {
  const token = extrairBearer(request.headers.get('authorization'))
  if (!token) return Response.json({ erro: 'sem-login' }, { status: 401, headers: SEM_CACHE })
  try {
    const { repo, dep } = dependencias()
    const login = await conferirLoginDoWidget(token, dep, false)
    if (!login.ok) return recusar(login.erro)
    await desconectarEsteAparelho(repo, login.usuario.id, login.sessaoId)
    return Response.json({ ok: true }, { headers: SEM_CACHE })
  } catch (e) {
    console.error('Falha ao desconectar o aparelho do widget:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: ERRO_APARELHO_FALHA }, { status: 500, headers: SEM_CACHE })
  }
}

export async function PATCH(request: Request) {
  const token = extrairBearer(request.headers.get('authorization'))
  if (!token) return Response.json({ erro: 'sem-login' }, { status: 401, headers: SEM_CACHE })
  try {
    const { dep } = dependencias()
    // O aparelho precisa estar registrado e ativo (é ele que recebe o push).
    const login = await conferirLoginDoWidget(token, dep)
    if (!login.ok) return recusar(login.erro)
    const corpo = (await lerCorpo(request)) as { fcmToken?: unknown }
    const r = await registrarTokenDoPush(criarPushWidgetRepo(criarClienteAdmin()), login.usuario.id, login.sessaoId, corpo.fcmToken === undefined ? undefined : corpo.fcmToken, new Date())
    return r.ok ? Response.json({ ok: true }, { headers: SEM_CACHE }) : Response.json({ ok: false, erro: r.erro }, { status: 400, headers: SEM_CACHE })
  } catch (e) {
    console.error('Falha ao guardar o push do widget:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: ERRO_APARELHO_FALHA }, { status: 500, headers: SEM_CACHE })
  }
}
