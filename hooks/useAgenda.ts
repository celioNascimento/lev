'use client'

import { useState } from 'react'
import { apagarCompromissoAcao, criarCompromissoAcao, editarCompromissoAcao, responderConviteAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { Compromisso, Repeticao, Resposta } from '@/lib/quadro/agenda'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesAgenda = {
  criar: typeof criarCompromissoAcao
  editar: typeof editarCompromissoAcao
  responder: typeof responderConviteAcao
  apagar: typeof apagarCompromissoAcao
}

export const ACOES_AGENDA: AcoesAgenda = { criar: criarCompromissoAcao, editar: editarCompromissoAcao, responder: responderConviteAcao, apagar: apagarCompromissoAcao }

// Estado da agenda: o formulário (compromisso novo ou edição de um que já existe) e os toques de responder e apagar.
export function useAgenda(acoes: AcoesAgenda, hoje: string) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAbertoBruto] = useState(false)
  // Qual cartão está em edição: o compromisso e a ocorrência (um que repete aparece em vários dias; só uma ocorrência abre o formulário).
  const [editando, setEditando] = useState<{ id: string; chave: string } | null>(null)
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
  // Para quem é o compromisso: vazio = a família (como sempre foi); com id = só aquele adulto (docs/passagem-muse-avisos-adultos.md).
  const [paraQuem, setParaQuem] = useState('')

  function limpar() {
    setTitulo(''); setHoraInicio(''); setHoraFim(''); setLocal(''); setRepete('nao'); setRepeteAte(''); setSoAdultos(false); setParaTodos(true); setConvidados([]); setParaQuem('')
  }

  // Abrir o formulário de compromisso novo fecha uma edição em andamento (e limpa o que ela deixou nos campos).
  function setAberto(v: boolean) {
    if (v && editando) {
      limpar()
      setDia(hoje)
      setEditando(null)
    }
    setAbertoBruto(v)
  }

  // Abre a edição no lugar do cartão, com o que o compromisso tem hoje. `convidados` são os convites de agora; quem criou fica de fora da
  // lista (ele sempre continua convidado).
  function editar(c: Compromisso, chave: string, convidadosAtuais: string[]) {
    setAbertoBruto(false)
    setErro(null)
    setEditando({ id: c.id, chave })
    setTitulo(c.titulo); setDia(c.dia); setHoraInicio(c.horaInicio ?? ''); setHoraFim(c.horaFim ?? ''); setLocal(c.local ?? '')
    setRepete(c.repete); setRepeteAte(c.repeteAte ?? ''); setSoAdultos(c.soAdultos); setParaTodos(c.paraTodos); setParaQuem(c.paraQuem ?? '')
    setConvidados(convidadosAtuais.filter((u) => u !== c.criadoPor))
  }

  function cancelarEdicao() {
    setErro(null)
    setEditando(null)
    limpar()
    setDia(hoje)
  }

  async function salvarEdicao() {
    if (!editando) return
    const dados = { id: editando.id, titulo, dia, horaInicio, horaFim, local, repete, repeteAte, soAdultos, paraTodos, convidados, ...(paraQuem ? { paraQuem } : {}) }
    if (await rodar(() => acoes.editar(dados) as Promise<Retorno>)) {
      setEditando(null)
      limpar()
      setDia(hoje)
    }
  }

  async function criar() {
    const dados = { titulo, dia, horaInicio, horaFim, local, repete, repeteAte, soAdultos, paraTodos, convidados, ...(paraQuem ? { paraQuem } : {}) }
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

  // Escolher um adulto fecha as outras escolhas (só adultos, só ele convidado); voltar para "a família" devolve o padrão.
  function escolherParaQuem(id: string) {
    setParaQuem(id)
    setSoAdultos(id !== '')
    setParaTodos(id === '')
    setConvidados([])
  }

  return {
    paraQuem, escolherParaQuem,
    aberto, setAberto, titulo, setTitulo, dia, setDia, horaInicio, setHoraInicio, horaFim, setHoraFim, local, setLocal, repete, setRepete,
    repeteAte, setRepeteAte, soAdultos, mudarSoAdultos, paraTodos, setParaTodos, convidados, alternarConvidado, erro, setErro, ocupado, criar,
    editando, editar, cancelarEdicao, salvarEdicao,
    responder: (compromissoId: string, resposta: Resposta, recado?: string) => rodar(() => acoes.responder({ compromissoId, resposta, recado }) as Promise<Retorno>),
    apagar: (id: string) => rodar(() => acoes.apagar(id) as Promise<Retorno>),
  }
}
