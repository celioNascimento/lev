'use server'

import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { parearTablet } from '@/services/familia-tablet'
import { criarTabletRepo } from '@/services/familia-tablet-repo'

// O tablet ainda não tem conta nem sessão: tudo aqui roda com a chave de serviço, depois de conferir o código (só o hash existe no banco).
// Deu certo: o servidor entra com a senha aleatória que acabou de criar (ela nunca sai daqui nem é guardada) e a sessão fica nos cookies do tablet.
// Sem a senha, ninguém consegue entrar de novo por esse login: se o tablet perder a sessão, o adulto gera um código novo.
export async function parearTabletAcao(e: { codigo: unknown }): Promise<{ ok: true } | { ok: false; erro: string }> {
  const r = await parearTablet(criarTabletRepo(null, criarClienteAdmin(), null), e, new Date())
  if (!r.ok) return r
  const db = await criarClienteServidor()
  const { error } = await db.auth.signInWithPassword({ email: r.email, password: r.senha })
  if (error) return { ok: false, erro: 'O tablet foi pareado, mas não conseguiu entrar. Peça a um adulto para desligá-lo na tela Gerir a família e gerar um código novo.' }
  return { ok: true }
}
