'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  apagarItemCofreAcao,
  ativarFamiliaCofreAcao,
  criarCofreAcao,
  dispensarAvisoCofreAcao,
  esvaziarLixeiraCofreAcao,
  excluirItemCofreAcao,
  liberarMembroCofreAcao,
  restaurarItemCofreAcao,
  salvarItemCofreAcao,
  trocarEnvelopesAcao,
} from '@/app/cofre/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import {
  abrirChaveDaCasa,
  abrirComMestra,
  abrirComRecuperacao,
  abrirItem,
  cifrarItem,
  criarCofre,
  ErroCofre,
  gerarChaveDaCasa,
  novaChaveRecuperacao,
  redefinirMestraComRecuperacao,
  selarChaveDaCasa,
  sessaoDaCasa,
  trocarMestra,
  type PerfilCofre,
  type SessaoCofre,
} from '@/lib/cofre/cripto'
import type { CasaDoCofre, DadosFamilia, MembroCofre } from '@/lib/cofre/familia'
import { montarConteudo, validarEntradaItem, type ConteudoItem, type ItemAberto } from '@/lib/cofre/tipos'
import { avaliarMestra } from '@/lib/cofre/forca'
import { criandoEm, editando } from '@/lib/espaco/com-espaco'
import { casaDoEspaco } from '@/lib/espaco/espaco'
import { lerEspacoDoNavegador } from '@/lib/espaco/navegador'
import type { LinhaItemCofre } from '@/services/cofre'

export type EstadoCofre = 'sem_cofre' | 'travado' | 'aberto'
export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string }

type Pendente = { perfil: PerfilCofre; sessao: SessaoCofre; chave: string }

const falhou = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })

const MSG_SEM_FAMILIA = 'O cofre da Família ainda não foi liberado para você. Veja em Segurança.'
const MSG_SEM_ESPACO = 'Escolha onde guardar: Meu ou Família.'

function mensagemDoErro(e: unknown): string {
  if (e instanceof ErroCofre) {
    if (e.codigo === 'mestra_errada') return 'Senha-mestra incorreta.'
    if (e.codigo === 'recuperacao_invalida') return 'Essa chave de recuperação não confere. Confira as letras e tente de novo.'
    if (e.codigo === 'formato') return 'Este cofre foi criado por uma versão mais nova do Levia. Atualize o aplicativo.'
  }
  return 'Não foi possível abrir o cofre agora. Tente de novo.'
}

type Entrada = { casas: CasaDoCofre[]; perfil: PerfilCofre | null; linhas: LinhaItemCofre[]; familia: DadosFamilia | null }

// O estado do cofre na tela. As chaves existem SÓ aqui, na memória do aparelho (nunca em localStorage, cookie nem servidor): sair da tela,
// travar ou fechar o app apaga tudo. O que vai ao servidor é sempre texto cifrado.
// Dois espaços: os itens "Meu" abrem com a chave do cofre da pessoa; os da "Família" com a chave da família, que a pessoa abre com a chave
// privada dela (o envelope veio de quem a liberou).
export function useCofre({ casas, perfil, linhas, familia }: Entrada) {
  const router = useRouter()
  const [sessao, setSessao] = useState<SessaoCofre | null>(null)
  const [pendente, setPendente] = useState<Pendente | null>(null)
  const [aberto, setAberto] = useState<{ sessao: SessaoCofre; linhas: LinhaItemCofre[]; familia: DadosFamilia | null; itens: ItemAberto[]; falhas: number } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const emUso = useRef(false)
  const familiaId = familia?.casaId ?? null

  // Estável de propósito: o auto-bloqueio depende dela e não pode rearmar o relógio a cada renderização.
  const bloquear = useCallback(() => {
    setSessao(null)
    setPendente(null)
    setAberto(null)
  }, [])

  const estado: EstadoCofre = sessao ? 'aberto' : perfil ? 'travado' : 'sem_cofre'

  // A chave da família como sessão de itens (abre o envelope com a chave privada da pessoa). Nula se ela ainda não foi liberada.
  const abrirFamilia = useCallback(
    async (s: SessaoCofre): Promise<SessaoCofre | null> => {
      if (!perfil || !familia?.chave) return null
      return sessaoDaCasa(await abrirChaveDaCasa(s, perfil, familia.chave, familia.casaId, familia.usuarioId))
    },
    [perfil, familia],
  )

  // Decifra os itens quando a sessão abre ou a lista muda. Itens que não abrem (bloco adulterado) só são contados.
  useEffect(() => {
    if (!sessao) return
    let cancelado = false
    void (async () => {
      const itens: ItemAberto[] = []
      let falhas = 0
      let chaveFamilia: SessaoCofre | null = null
      try {
        chaveFamilia = await abrirFamilia(sessao)
      } catch {
        chaveFamilia = null
      }
      for (const l of linhas) {
        const chave = l.casaId === familiaId ? chaveFamilia : sessao
        if (!chave) {
          falhas++
          continue
        }
        try {
          const conteudo = await abrirItem<ConteudoItem>(chave, { iv: l.iv, blob: l.blob }, { casaId: l.casaId, id: l.id })
          itens.push({ id: l.id, casaId: l.casaId, versao: l.versao, apagadoEm: l.apagadoEm, conteudo })
        } catch {
          falhas++
        }
      }
      if (!cancelado) setAberto({ sessao, linhas, familia, itens, falhas })
    })()
    return () => {
      cancelado = true
    }
  }, [sessao, linhas, familia, familiaId, abrirFamilia])

  // Só vale a leitura feita para a sessão e a lista de agora (evita mostrar itens de uma sessão que já travou).
  const itens = aberto && aberto.sessao === sessao && aberto.linhas === linhas && aberto.familia === familia ? aberto.itens : null
  const falhasDeLeitura = aberto && aberto.sessao === sessao ? aberto.falhas : 0

  // Roda uma operação sem deixar o botão preso (limite de tempo) e sem duas ao mesmo tempo.
  async function operar<T>(f: () => Promise<Resultado<T>>): Promise<Resultado<T>> {
    if (emUso.current) return falhou('Aguarde terminar a operação anterior.')
    emUso.current = true
    setOcupado(true)
    try {
      return await f()
    } catch (e) {
      return falhou(e instanceof ErroCofre ? mensagemDoErro(e) : mensagemDeFalha(e))
    } finally {
      emUso.current = false
      setOcupado(false)
    }
  }

  const chamar = async (promessa: Promise<{ ok: true } | { ok: false; erro: string }>): Promise<Resultado> => {
    const r = await comLimite(promessa)
    if (!r.ok) return falhou(r.erro)
    router.refresh()
    return { ok: true }
  }

  // A chave que cifra os itens de uma casa: a da pessoa (Meu) ou a da família.
  async function chaveDaCasa(s: SessaoCofre, casaId: string): Promise<SessaoCofre | null> {
    return casaId === familiaId ? abrirFamilia(s) : s
  }

  // Alterar ou apagar não vale em "Tudo" (só ver e criar): `editando` devolve o aviso de sempre.
  const comoEdicao = (f: () => Promise<Resultado>) => editando(f)() as Promise<Resultado>
  const casaDe = (id: string) => itens?.find((i) => i.id === id)?.casaId

  return {
    estado,
    ocupado,
    itens,
    falhasDeLeitura,
    casas,
    familia,
    pendente: pendente ? { chave: pendente.chave } : null,

    // Passo 1 da criação: gera tudo no aparelho e mostra a chave de recuperação. Nada vai ao servidor ainda.
    preparar: (mestra: string) =>
      operar<{ chave: string }>(async () => {
        const v = avaliarMestra(mestra)
        if (!v.ok) return falhou(v.erro)
        const c = await criarCofre(mestra)
        setPendente({ perfil: c.perfil, sessao: c.sessao, chave: c.chaveRecuperacao })
        return { ok: true, chave: c.chaveRecuperacao }
      }),
    cancelarCriacao: () => setPendente(null),
    // Passo 2: a pessoa confirmou que guardou a chave; só agora o cofre (cifrado) é gravado.
    confirmarCriacao: () =>
      operar(async () => {
        if (!pendente) return falhou('Comece de novo: informe a senha-mestra.')
        const r = await chamar(criarCofreAcao(pendente.perfil))
        if (r.ok) {
          setSessao(pendente.sessao)
          setPendente(null)
        }
        return r
      }),

    desbloquear: (mestra: string) =>
      operar(async () => {
        if (!perfil) return falhou('Você ainda não criou o cofre.')
        if (!mestra) return falhou('Digite a senha-mestra.')
        setSessao(await abrirComMestra(mestra, perfil))
        return { ok: true }
      }),

    // "Esqueci a mestra": a chave de recuperação abre o cofre e a pessoa já define uma mestra nova.
    recuperar: (chave: string, novaMestra: string) =>
      operar(async () => {
        if (!perfil) return falhou('Você ainda não criou o cofre.')
        const v = avaliarMestra(novaMestra)
        if (!v.ok) return falhou(v.erro)
        const nova = await redefinirMestraComRecuperacao(perfil, chave, novaMestra)
        const abertoAgora = await abrirComRecuperacao(chave, perfil)
        const r = await chamar(trocarEnvelopesAcao({ esperado: { vkMestra: perfil.vkMestra, vkRecuperacao: perfil.vkRecuperacao }, novo: nova }))
        if (r.ok) setSessao(abertoAgora)
        return r
      }),

    bloquear,

    // Cria (sem `existente`) ou altera um item. O conteúdo é cifrado aqui; o servidor só recebe o bloco.
    // Item novo: o espaço (Meu ou Família) é o do seletor; em "Tudo" a folha "Em qual espaço?" pergunta antes de cifrar.
    // Item que já existe: fica na casa em que está (e em "Tudo" não se altera).
    salvarItem: (entrada: unknown, existente?: ItemAberto) =>
      operar(async () => {
        if (!sessao) return falhou('O cofre está trancado.')
        const v = validarEntradaItem(entrada)
        if (!v.ok) return falhou(v.erro)
        const gravar = async (casaId: string): Promise<Resultado> => {
          const chave = await chaveDaCasa(sessao, casaId)
          if (!chave) return falhou(MSG_SEM_FAMILIA)
          const id = existente?.id ?? globalThis.crypto.randomUUID()
          const conteudo = montarConteudo(v.item, existente?.conteudo ?? null, new Date().toISOString())
          const env = await cifrarItem(chave, conteudo, { casaId, id })
          return chamar(salvarItemCofreAcao({ id, iv: env.iv, blob: env.blob, versao: existente?.versao, casaId }))
        }
        if (existente) return comoEdicao(() => gravar(existente.casaId))
        return criandoEm(async (escolha) => {
          const casaId = casaDoEspaco(casas, escolha)
          return casaId ? gravar(casaId) : falhou(MSG_SEM_ESPACO)
        })() as Promise<Resultado>
      }),
    mandarParaLixeira: (id: string) =>
      operar(() => comoEdicao(() => chamar(apagarItemCofreAcao(id, casaDe(id))))),
    restaurar: (id: string) => operar(() => comoEdicao(() => chamar(restaurarItemCofreAcao(id, casaDe(id))))),
    excluirParaSempre: (id: string) => operar(() => comoEdicao(() => chamar(excluirItemCofreAcao(id, casaDe(id))))),
    // Esvazia a lixeira do espaço escolhido (Meu ou Família); em "Tudo" pede para escolher um.
    esvaziarLixeira: () =>
      operar(() =>
        comoEdicao(async () => {
          const casaId = casaDoEspaco(casas, lerEspacoDoNavegador())
          return casaId ? chamar(esvaziarLixeiraCofreAcao(casaId)) : falhou(MSG_SEM_ESPACO)
        }),
      ),

    trocarMestra: (atual: string, nova: string) =>
      operar(async () => {
        if (!perfil) return falhou('Você ainda não criou o cofre.')
        const v = avaliarMestra(nova)
        if (!v.ok) return falhou(v.erro)
        const novos = await trocarMestra(perfil, atual, nova)
        return chamar(trocarEnvelopesAcao({ esperado: { vkMestra: perfil.vkMestra, vkRecuperacao: perfil.vkRecuperacao }, novo: novos }))
      }),

    // Chave de recuperação nova (a antiga deixa de valer). Devolve a chave para mostrar UMA vez.
    novaChaveRecuperacao: (mestra: string) =>
      operar<{ chave: string }>(async () => {
        if (!perfil) return falhou('Você ainda não criou o cofre.')
        const n = await novaChaveRecuperacao(perfil, mestra)
        const r = await chamar(trocarEnvelopesAcao({ esperado: { vkMestra: perfil.vkMestra, vkRecuperacao: perfil.vkRecuperacao }, novo: { vkRecuperacao: n.vkRecuperacao } }))
        return r.ok ? { ok: true, chave: n.chaveRecuperacao } : r
      }),

    // --- Cofre da Família (opcional) ---------------------------------------------------------------------------------------------
    // Ativa: cria a chave da família neste aparelho e guarda uma cópia envelopada só para a pessoa. Ninguém mais passa a ter acesso até ser liberado.
    ativarFamilia: () =>
      operar(async () => {
        if (!sessao || !perfil || !familia) return falhou('Destrave o cofre para ativar o da Família.')
        const bytes = gerarChaveDaCasa()
        try {
          const envelope = await selarChaveDaCasa(sessao, perfil, { userId: familia.usuarioId, chavePublica: perfil.chavePublica }, familia.casaId, bytes)
          return await chamar(ativarFamiliaCofreAcao({ casaId: familia.casaId, envelope }))
        } finally {
          bytes.fill(0)
        }
      }),
    // Libera uma pessoa da casa. A tela só chama depois de quem libera confirmar que o código de conferência é o mesmo da tela da pessoa.
    liberarMembro: (destino: MembroCofre) =>
      operar(async () => {
        if (!sessao || !perfil || !familia?.chave) return falhou('Só quem já tem a chave da Família pode liberar outra pessoa.')
        if (!destino.chavePublica) return falhou('Essa pessoa ainda não criou o cofre dela.')
        const bytes = await abrirChaveDaCasa(sessao, perfil, familia.chave, familia.casaId, familia.usuarioId)
        try {
          const envelope = await selarChaveDaCasa(sessao, perfil, { userId: destino.userId, chavePublica: destino.chavePublica }, familia.casaId, bytes)
          return await chamar(liberarMembroCofreAcao({ casaId: familia.casaId, destinoId: destino.userId, destinoChavePublica: destino.chavePublica, envelope }))
        } finally {
          bytes.fill(0)
        }
      }),
    dispensarAviso: (id: string) => operar(() => chamar(dispensarAvisoCofreAcao(id))),
  }
}

export type Cofre = ReturnType<typeof useCofre>
