'use server'

import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { salvarPreferenciaDeAviso } from '@/services/avisos-preferencias'
import { criarAvisosPreferenciasRepo } from '@/services/avisos-preferencias-repo'
import { papelDaPessoa } from '@/services/papel-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// Liga ou desliga uma das três chaves de aviso. O servidor confere o login e grava só na linha da própria pessoa.
export async function salvarPreferenciaDeAvisoAcao(entrada: unknown): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
  const papel = (await papelDaPessoa(await criarClienteDoEspaco(), usuario.id)) ?? 'adulto'
  return salvarPreferenciaDeAviso(criarAvisosPreferenciasRepo(await criarClienteServidor(), criarClienteAdmin()), usuario.id, papel, entrada)
}
