'use server'

import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { escolherPrimeiraSenha } from '@/services/familia-filho'
import { criarPrimeiraSenhaRepo } from '@/services/familia-filho-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// A pessoa logada com senha provisória escolhe a própria. O servidor confere o aviso na conta (não confia na tela) e tira o aviso ao gravar.
export async function escolherPrimeiraSenhaAcao(e: { nova: unknown; confirmacao: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  return escolherPrimeiraSenha(criarPrimeiraSenhaRepo(criarClienteAdmin()), usuario.id, e)
}
