import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteServidor } from '@/lib/supabase/server'

// Quem pede e com que nível de login, lido da SESSÃO (nunca do pedido). Só para código de servidor.
// Mesma leitura que as telas do Muse fazem (app/seguranca/muse/acoes.ts).
export async function pedidoDaSessao(): Promise<{ userId: string; nivel: 'aal1' | 'aal2' | null; agora: Date } | null> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const nivel = data?.currentLevel === 'aal2' ? 'aal2' : data?.currentLevel === 'aal1' ? 'aal1' : null
  return { userId: usuario.id, nivel, agora: new Date() }
}
