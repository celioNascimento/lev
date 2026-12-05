import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { nomeDoArquivo } from '@/lib/privacidade/exportacao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { reunirMeusDados } from '@/services/meus-dados'
import { criarMeusDadosRepo } from '@/services/meus-dados-repo'

// Baixa uma cópia dos dados da própria pessoa (LGPD art. 18). O id vem da sessão, nunca do pedido.
// O proxy já exige login e segundo fator em toda rota /api que não é do cron; aqui conferimos de novo.

export const maxDuration = 60

export async function GET() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return Response.json({ ok: false, erro: 'Entre no Levia para baixar seus dados.' }, { status: 401 })
  try {
    const agora = new Date()
    const arquivo = await reunirMeusDados(criarMeusDadosRepo(criarClienteAdmin()), usuario.id, agora)
    return new Response(JSON.stringify(arquivo, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${nomeDoArquivo(agora)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('Falha ao exportar os dados:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'Não foi possível montar o arquivo agora. Tente de novo em instantes.' }, { status: 500 })
  }
}
