'use client'

import { useState } from 'react'
import { apagarLembreteAcao, criarLembreteAcao, desfazerLembreteAcao, editarLembreteAcao, marcarLembreteAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { Repeticao } from '@/lib/quadro/agenda'
import type { Lembrete } from '@/lib/quadro/lembretes'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesLembretes = {
  criar: typeof criarLembreteAcao
  editar: typeof editarLembreteAcao
  marcar: typeof marcarLembreteAcao
  desfazer: typeof desfazerLembreteAcao
  apagar: typeof apagarLembreteAcao
}

export const ACOES_LEMBRETES: AcoesLembretes = { criar: criarLembreteAcao, editar: editarLembreteAcao, marcar: marcarLembreteAcao, desfazer: desfazerLembreteAcao, apagar: apagarLembreteAcao }

// Estado dos lembretes: o formulário (lembrete novo ou edição) e os toques de feito, desfazer e apagar.
export function useLembretes(acoes: AcoesLembretes, hoje: string, eu: string) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  // aberto = formulário de lembrete novo; editando = id do lembrete em edição (só um formulário por vez).
  const [aberto, setAberto] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [titulo, setTitulo] = useState('')
  const [dia, setDia] = useState(hoje)
  const [hora, setHora] = useState('')
  const [repete, setRepete] = useState<Repeticao>('nao')
  const [daFamilia, setDaFamilia] = useState(false)
  const [responsavelId, setResponsavelId] = useState(eu)

  function limpar() {
    setTitulo(''); setDia(hoje); setHora(''); setRepete('nao'); setDaFamilia(false); setResponsavelId(eu)
  }

  function novoLembrete() {
    limpar(); setErro(null); setEditando(null); setAberto(true)
  }

  function editar(l: Lembrete) {
    setTitulo(l.titulo); setDia(l.dia); setHora(l.hora ?? ''); setRepete(l.repete); setDaFamilia(l.daFamilia); setResponsavelId(l.responsavelId)
    setErro(null); setAberto(false); setEditando(l.id)
  }

  function fechar() {
    setErro(null); setAberto(false); setEditando(null)
  }

  async function salvar() {
    const dados = { titulo, dia, hora, repete, daFamilia, responsavelId }
    const ok = await rodar(() => (editando ? acoes.editar({ id: editando, ...dados }) : acoes.criar(dados)) as Promise<Retorno>)
    if (ok) {
      limpar(); setAberto(false); setEditando(null)
    }
  }

  return {
    aberto, editando, novoLembrete, editar, fechar, salvar,
    titulo, setTitulo, dia, setDia, hora, setHora, repete, setRepete, daFamilia, setDaFamilia, responsavelId, setResponsavelId,
    erro, ocupado,
    marcar: (id: string) => rodar(() => acoes.marcar(id) as Promise<Retorno>),
    desfazer: (id: string) => rodar(() => acoes.desfazer(id) as Promise<Retorno>),
    apagar: (id: string) => rodar(() => acoes.apagar(id) as Promise<Retorno>),
  }
}
