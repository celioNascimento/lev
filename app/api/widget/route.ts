import { criarClienteAdmin } from '@/lib/supabase/admin'
import { extrairBearer, lerOpcoes } from '@/lib/widget/requisicao'
import { aparelhoEstaAtivo } from '@/services/aparelhos-widget'
import { criarAparelhosRepo } from '@/services/aparelhos-widget-repo'
import { criarClienteDoToken, lerPayloadDoWidget } from '@/services/widget'

// O que o widget do Android lê: a atenção do dia (faixa de urgência e próximos dias) já montada para a pessoa.
// Não usa cookies: o widget manda o token da sessão própria dele em "Authorization: Bearer <token>".
// Esta rota passa direto pela barreira de login do app (ver rotaComSegredoProprio) e confere tudo por conta própria.

export const maxDuration = 30

// Nada daqui pode ficar em cache (nem no aparelho, nem em intermediários): são dados da casa.
const SEM_CACHE = { 'Cache-Control': 'no-store' }

export async function GET(request: Request) {
  const token = extrairBearer(request.headers.get('authorization'))
  if (!token) return Response.json({ erro: 'sem-login' }, { status: 401, headers: SEM_CACHE })

  try {
    const resultado = await lerPayloadDoWidget(token, lerOpcoes(new URL(request.url).searchParams), {
      criarClienteDoToken,
      criarAdmin: criarClienteAdmin,
      agora: () => new Date(),
      aparelhoAtivo: (sessaoId, agora) => aparelhoEstaAtivo(criarAparelhosRepo(criarClienteAdmin()), sessaoId, agora),
    })
    if (resultado.ok) return Response.json(resultado.payload, { headers: SEM_CACHE })
    return Response.json({ erro: resultado.erro }, { status: resultado.erro === 'sem-login' ? 401 : 403, headers: SEM_CACHE })
  } catch (e) {
    // Só o texto vai para o log, nunca o token nem o corpo da resposta.
    console.error('Falha no widget:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ erro: 'falha-interna' }, { status: 500, headers: SEM_CACHE })
  }
}
