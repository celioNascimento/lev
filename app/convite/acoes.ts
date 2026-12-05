'use server'

import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { aceitarConvite } from '@/services/familia-convite'
import { criarConviteRepo } from '@/services/familia-convite-repo'

// A pessoa convidada ainda não tem conta nem sessão: tudo aqui roda com a chave de serviço, depois de conferir o código (só o hash existe no banco).
// Deu certo: já entra com a senha que acabou de escolher. O Levia então pede o segundo fator (cadastrar o aparelho dela).
export async function aceitarConviteAcao(e: { codigo: unknown; nome: unknown; email: unknown; senha: unknown; confirmacao: unknown; aceite: unknown }): Promise<{ ok: true } | { ok: false; erro: string }> {
  const r = await aceitarConvite(criarConviteRepo(null, criarClienteAdmin(), null), e, new Date())
  if (!r.ok) return r
  const db = await criarClienteServidor()
  // A conta já existe: se a entrada automática falhar, a pessoa entra pela tela de sempre.
  await db.auth.signInWithPassword({ email: r.email, password: String(e.senha) })
  return { ok: true }
}
