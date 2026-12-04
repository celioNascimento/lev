import type { SupabaseClient } from '@supabase/supabase-js'
import type { PerfilCofre } from '@/lib/cofre/formato'
import { listarCasas } from './casas-repo'
import type { CofreRepo, LinhaItemCofre } from './cofre'

// Leitura com o cliente do USUÁRIO (RLS: só o próprio perfil e os itens das casas dele, com 2º fator). Gravação pelo cliente de SERVIÇO,
// depois de o serviço conferir a casa pessoal. Atenção: use o cliente comum (criarClienteServidor), NÃO o `criarClienteDoEspaco`:
// o filtro de espaço acrescentaria `casa_id in (...)` e `cofre_perfis` não tem casa_id; o cofre também precisa enxergar sempre a casa pessoal.
// Só trafega texto cifrado (base64): nada aqui é senha nem chave aberta.

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'
const JA_EXISTE = '23505'

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

type LinhaPerfil = { formato: unknown; kdf: unknown; salt: unknown; vk_mestra: unknown; vk_recuperacao: unknown; chave_publica: unknown; chave_privada_env: unknown }

const paraPerfil = (l: LinhaPerfil): PerfilCofre => ({
  formato: Number(l.formato),
  kdf: l.kdf as PerfilCofre['kdf'],
  salt: String(l.salt),
  vkMestra: String(l.vk_mestra),
  vkRecuperacao: String(l.vk_recuperacao),
  chavePublica: String(l.chave_publica),
  chavePrivadaEnv: String(l.chave_privada_env),
})

export function criarCofreRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): CofreRepo {
  return {
    async casaPessoalId() {
      // `casas` só responde a membros com 2º fator: sem ele, nenhuma casa volta e o cofre recusa.
      const casas = await listarCasas(usuarioDb)
      return casas.find((c) => c.tipo === 'pessoal')?.id ?? null
    },
    async lerPerfil() {
      const { data, error } = await usuarioDb.from('cofre_perfis').select('formato, kdf, salt, vk_mestra, vk_recuperacao, chave_publica, chave_privada_env').eq('user_id', usuarioId).maybeSingle()
      if (error) {
        if (tabelaAusente(error)) return undefined
        falha('ler o cofre', error)
      }
      return data ? paraPerfil(data) : null
    },
    async listarItens(casaId) {
      const { data, error } = await usuarioDb.from('cofre_itens').select('id, casa_id, iv, blob, versao, apagado_em, atualizado_em').eq('casa_id', casaId).order('criado_em', { ascending: true }).limit(2000)
      if (error) {
        if (tabelaAusente(error)) return []
        falha('ler os itens do cofre', error)
      }
      return (data ?? []).map((l): LinhaItemCofre => ({ id: String(l.id), casaId: String(l.casa_id), iv: String(l.iv), blob: String(l.blob), versao: Number(l.versao), apagadoEm: l.apagado_em ? String(l.apagado_em) : null, atualizadoEm: String(l.atualizado_em) }))
    },
    async criarPerfil(p) {
      const { error } = await servicoDb.from('cofre_perfis').insert({ user_id: usuarioId, formato: p.formato, kdf: p.kdf, salt: p.salt, vk_mestra: p.vkMestra, vk_recuperacao: p.vkRecuperacao, chave_publica: p.chavePublica, chave_privada_env: p.chavePrivadaEnv })
      if (error) {
        if (error.code === JA_EXISTE) return false
        falha('criar o cofre', error)
      }
      return true
    },
    async trocarEnvelopes(esperado, novo) {
      const campos: Record<string, unknown> = { atualizado_em: new Date().toISOString() }
      if (novo.kdf !== undefined) campos.kdf = novo.kdf
      if (novo.salt !== undefined) campos.salt = novo.salt
      if (novo.vkMestra !== undefined) campos.vk_mestra = novo.vkMestra
      if (novo.vkRecuperacao !== undefined) campos.vk_recuperacao = novo.vkRecuperacao
      const { data, error } = await servicoDb.from('cofre_perfis').update(campos).eq('user_id', usuarioId).eq('vk_mestra', esperado.vkMestra).eq('vk_recuperacao', esperado.vkRecuperacao).select('user_id')
      if (error) falha('trocar as chaves do cofre', error)
      return (data ?? []).length > 0
    },
    async criarItem(l) {
      const { error } = await servicoDb.from('cofre_itens').insert({ id: l.id, casa_id: l.casaId, criado_por: usuarioId, iv: l.iv, blob: l.blob })
      if (error) {
        if (error.code === JA_EXISTE) return false
        falha('criar o item', error)
      }
      return true
    },
    async atualizarItem(casaId, id, versaoEsperada, novo) {
      // Só o que está fora da lixeira e ainda na versão que a pessoa viu.
      const { data, error } = await servicoDb.from('cofre_itens').update({ iv: novo.iv, blob: novo.blob, versao: versaoEsperada + 1, atualizado_em: new Date().toISOString() }).eq('id', id).eq('casa_id', casaId).eq('versao', versaoEsperada).is('apagado_em', null).select('id')
      if (error) falha('atualizar o item', error)
      return (data ?? []).length > 0
    },
    async definirApagado(casaId, id, quando) {
      const { data, error } = await servicoDb.from('cofre_itens').update({ apagado_em: quando }).eq('id', id).eq('casa_id', casaId).select('id')
      if (error) falha('mover o item', error)
      return (data ?? []).length > 0
    },
    async excluirItem(casaId, id) {
      const { data, error } = await servicoDb.from('cofre_itens').delete().eq('id', id).eq('casa_id', casaId).not('apagado_em', 'is', null).select('id')
      if (error) falha('excluir o item', error)
      return (data ?? []).length > 0
    },
    async esvaziarLixeira(casaId) {
      const { data, error } = await servicoDb.from('cofre_itens').delete().eq('casa_id', casaId).not('apagado_em', 'is', null).select('id')
      if (error) falha('esvaziar a lixeira', error)
      return (data ?? []).length
    },
  }
}
