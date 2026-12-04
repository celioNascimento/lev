'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { apagarItemCofreAcao, criarCofreAcao, esvaziarLixeiraCofreAcao, excluirItemCofreAcao, restaurarItemCofreAcao, salvarItemCofreAcao, trocarEnvelopesAcao } from '@/app/cofre/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { abrirComMestra, abrirComRecuperacao, abrirItem, cifrarItem, criarCofre, ErroCofre, novaChaveRecuperacao, redefinirMestraComRecuperacao, trocarMestra, type PerfilCofre, type SessaoCofre } from '@/lib/cofre/cripto'
import { montarConteudo, validarEntradaItem, type ConteudoItem, type ItemAberto } from '@/lib/cofre/tipos'
import { avaliarMestra } from '@/lib/cofre/forca'
import type { LinhaItemCofre } from '@/services/cofre'

export type EstadoCofre = 'sem_cofre' | 'travado' | 'aberto'
export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string }

type Pendente = { perfil: PerfilCofre; sessao: SessaoCofre; chave: string }

const falhou = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })

function mensagemDoErro(e: unknown): string {
  if (e instanceof ErroCofre) {
    if (e.codigo === 'mestra_errada') return 'Senha-mestra incorreta.'
    if (e.codigo === 'recuperacao_invalida') return 'Essa chave de recuperação não confere. Confira as letras e tente de novo.'
    if (e.codigo === 'formato') return 'Este cofre foi criado por uma versão mais nova do Lev. Atualize o aplicativo.'
  }
  return 'Não foi possível abrir o cofre agora. Tente de novo.'
}

// O estado do cofre na tela. As chaves existem SÓ aqui, na memória do aparelho (nunca em localStorage, cookie nem servidor): sair da tela,
// travar ou fechar o app apaga tudo. O que vai ao servidor é sempre texto cifrado.
export function useCofre({ casaId, perfil, linhas }: { casaId: string | null; perfil: PerfilCofre | null; linhas: LinhaItemCofre[] }) {
  const router = useRouter()
  const [sessao, setSessao] = useState<SessaoCofre | null>(null)
  const [pendente, setPendente] = useState<Pendente | null>(null)
  const [aberto, setAberto] = useState<{ sessao: SessaoCofre; linhas: LinhaItemCofre[]; itens: ItemAberto[]; falhas: number } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const emUso = useRef(false)

  // Estável de propósito: o auto-bloqueio depende dela e não pode rearmar o relógio a cada renderização.
  const bloquear = useCallback(() => {
    setSessao(null)
    setPendente(null)
    setAberto(null)
  }, [])

  const estado: EstadoCofre = sessao ? 'aberto' : perfil ? 'travado' : 'sem_cofre'

  // Decifra os itens quando a sessão abre ou a lista muda. Itens que não abrem (bloco adulterado) só são contados.
  useEffect(() => {
    if (!sessao) return
    let cancelado = false
    void (async () => {
      const itens: ItemAberto[] = []
      let falhas = 0
      for (const l of linhas) {
        try {
          const conteudo = await abrirItem<ConteudoItem>(sessao, { iv: l.iv, blob: l.blob }, { casaId: l.casaId, id: l.id })
          itens.push({ id: l.id, versao: l.versao, apagadoEm: l.apagadoEm, conteudo })
        } catch {
          falhas++
        }
      }
      if (!cancelado) setAberto({ sessao, linhas, itens, falhas })
    })()
    return () => {
      cancelado = true
    }
  }, [sessao, linhas])

  // Só vale a leitura feita para a sessão e a lista de agora (evita mostrar itens de uma sessão que já travou).
  const itens = aberto && aberto.sessao === sessao && aberto.linhas === linhas ? aberto.itens : null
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

  return {
    estado,
    ocupado,
    itens,
    falhasDeLeitura,
    casaId,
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
    salvarItem: (entrada: unknown, existente?: ItemAberto) =>
      operar(async () => {
        if (!sessao || !casaId) return falhou('O cofre está trancado.')
        const v = validarEntradaItem(entrada)
        if (!v.ok) return falhou(v.erro)
        const id = existente?.id ?? globalThis.crypto.randomUUID()
        const conteudo = montarConteudo(v.item, existente?.conteudo ?? null, new Date().toISOString())
        const env = await cifrarItem(sessao, conteudo, { casaId, id })
        return chamar(salvarItemCofreAcao({ id, iv: env.iv, blob: env.blob, versao: existente?.versao }))
      }),
    mandarParaLixeira: (id: string) => operar(() => chamar(apagarItemCofreAcao(id))),
    restaurar: (id: string) => operar(() => chamar(restaurarItemCofreAcao(id))),
    excluirParaSempre: (id: string) => operar(() => chamar(excluirItemCofreAcao(id))),
    esvaziarLixeira: () => operar(() => chamar(esvaziarLixeiraCofreAcao())),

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
  }
}

export type Cofre = ReturnType<typeof useCofre>
