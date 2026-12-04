'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { restaurarDisposicao, salvarDisposicao } from '@/services/home-disposicao'
import { criarDisposicaoRepo } from '@/services/home-disposicao-repo'
import { papelDaPessoa } from '@/services/papel-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// A organização da tela inicial de CADA pessoa: o servidor confere o login e grava só na linha dela.
const NEGADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }

export async function salvarDisposicaoDaHomeAcao(entrada: unknown): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const papel = (await papelDaPessoa(await criarClienteDoEspaco(), usuario.id)) ?? 'adulto'
  const r = await salvarDisposicao(criarDisposicaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), papel, entrada)
  if (r.ok) revalidatePath('/')
  return r
}

export async function restaurarDisposicaoDaHomeAcao(): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await restaurarDisposicao(criarDisposicaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id))
  if (r.ok) revalidatePath('/')
  return r
}
