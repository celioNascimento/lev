'use server'

import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { aceitarTextos } from '@/services/aceite'
import { criarAceiteRepo } from '@/services/aceite-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// A pessoa logada (com segundo fator) aceita a versão atual dos Termos e da Política. O servidor confere o login e o papel;
// a versão é a do servidor (nunca a que vem da tela) e os filhos pendentes também são lidos aqui (a tela só diz "sim" ou "não").
export async function aceitarTextosAcao(e: { aceito: unknown; pelosFilhos: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  return aceitarTextos(criarAceiteRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, e, VERSAO_DOCUMENTOS)
}
