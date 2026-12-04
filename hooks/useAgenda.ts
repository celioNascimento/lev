'use client'

import { useState } from 'react'
import { apagarCompromissoAcao, criarCompromissoAcao, responderConviteAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { Repeticao, Resposta } from '@/lib/quadro/agenda'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesAgenda = {
  criar: typeof criarCompromissoAcao
  responder: typeof responderConviteAcao
  apagar: typeof apagarCompromissoAcao
}

export const ACOES_AGENDA: AcoesAgenda = { criar: criarCompromissoAcao, responder: responderConviteAcao, apagar: apagarCompromissoAcao }

// Estado da agenda: o formulário de compromisso novo e os toques de responder e apagar.
export function useAgenda(acoes: AcoesAgenda, hoje: string) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [dia, setDia] = useState(hoje)
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFim, setHoraFim] = useState('')
  const [local, setLocal] = useState('')
  const [repete, setRepete] = useState<Repeticao>('nao')
  const [repeteAte, setRepeteAte] = useState('')
  const [soAdultos, setSoAdultos] = useState(false)
  const [paraTodos, setParaTodos] = useState(true)
  const [convidados, setConvidados] = useState<string[]>([])

  function limpar() {
    setTitulo(''); setHoraInicio(''); setHoraFim(''); setLocal(''); setRepete('nao'); setRepeteAte(''); setSoAdultos(false); setParaTodos(true); setConvidados([])
  }

  async function criar() {
    const dados = { titulo, dia, horaInicio, horaFim, local, repete, repeteAte, soAdultos, paraTodos, convidados }
    if (await rodar(() => acoes.criar(dados) as Promise<Retorno>)) {
      limpar()
      setAberto(false)
    }
  }

  function alternarConvidado(id: string) {
    setConvidados((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]))
  }

  // Surpresa só para adultos: quem ainda não é adulto sai da lista de convidados na hora (a tela esconde os filhos; o servidor confere de novo).
  function mudarSoAdultos(v: boolean, filhos: string[]) {
    setSoAdultos(v)
    if (v) setConvidados((atual) => atual.filter((x) => !filhos.includes(x)))
  }

  return {
    aberto, setAberto, titulo, setTitulo, dia, setDia, horaInicio, setHoraInicio, horaFim, setHoraFim, local, setLocal, repete, setRepete,
    repeteAte, setRepeteAte, soAdultos, mudarSoAdultos, paraTodos, setParaTodos, convidados, alternarConvidado, erro, setErro, ocupado, criar,
    responder: (compromissoId: string, resposta: Resposta, recado?: string) => rodar(() => acoes.responder({ compromissoId, resposta, recado }) as Promise<Retorno>),
    apagar: (id: string) => rodar(() => acoes.apagar(id) as Promise<Retorno>),
  }
}
