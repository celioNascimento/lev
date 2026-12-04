'use client'

import { useState } from 'react'
import { apagarTarefaAcao, conferirTarefaAcao, criarTarefaAcao, editarTarefaAcao, marcarTarefaAcao, privacidadeTarefaAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { Tarefa } from '@/lib/quadro/tarefas'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesTarefas = {
  criar: typeof criarTarefaAcao
  editar: typeof editarTarefaAcao
  marcar: typeof marcarTarefaAcao
  conferir: typeof conferirTarefaAcao
  privacidade: typeof privacidadeTarefaAcao
  apagar: typeof apagarTarefaAcao
}

export const ACOES_TAREFAS: AcoesTarefas = {
  criar: criarTarefaAcao,
  editar: editarTarefaAcao,
  marcar: marcarTarefaAcao,
  conferir: conferirTarefaAcao,
  privacidade: privacidadeTarefaAcao,
  apagar: apagarTarefaAcao,
}

// Estado das tarefas: o formulário (tarefa nova ou edição) e os toques de marcar, conferir, devolver, esconder e apagar.
export function useTarefas(acoes: AcoesTarefas, hoje: string, eu: string) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  // aberto = formulário de tarefa nova; editando = id da tarefa que está sendo editada (só um formulário por vez).
  const [aberto, setAberto] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [titulo, setTitulo] = useState('')
  const [materia, setMateria] = useState('')
  const [prazo, setPrazo] = useState(hoje)
  const [responsavelId, setResponsavelId] = useState(eu)
  const [repeteSemanal, setRepeteSemanal] = useState(false)
  const [privada, setPrivada] = useState(false)

  function limpar() {
    setTitulo(''); setMateria(''); setPrazo(hoje); setResponsavelId(eu); setRepeteSemanal(false); setPrivada(false)
  }

  function novaTarefa() {
    limpar(); setErro(null); setEditando(null); setAberto(true)
  }

  function editar(t: Tarefa) {
    setTitulo(t.titulo); setMateria(t.materia ?? ''); setPrazo(t.prazo); setResponsavelId(t.responsavelId); setRepeteSemanal(t.repeteSemanal); setPrivada(t.privada)
    setErro(null); setAberto(false); setEditando(t.id)
  }

  function fechar() {
    setErro(null); setAberto(false); setEditando(null)
  }

  async function salvar() {
    const dados = { titulo, materia, prazo, repeteSemanal, privada, responsavelId }
    const ok = await rodar(() => (editando ? acoes.editar({ id: editando, ...dados }) : acoes.criar(dados)) as Promise<Retorno>)
    if (ok) {
      limpar(); setAberto(false); setEditando(null)
    }
  }

  return {
    aberto, editando, novaTarefa, editar, fechar, salvar,
    titulo, setTitulo, materia, setMateria, prazo, setPrazo, responsavelId, setResponsavelId, repeteSemanal, setRepeteSemanal, privada, setPrivada,
    erro, ocupado,
    marcar: (id: string, feita: boolean) => rodar(() => acoes.marcar({ id, feita }) as Promise<Retorno>),
    conferir: (id: string) => rodar(() => acoes.conferir(id) as Promise<Retorno>),
    privacidade: (id: string, privada: boolean) => rodar(() => acoes.privacidade({ id, privada }) as Promise<Retorno>),
    apagar: (id: string) => rodar(() => acoes.apagar(id) as Promise<Retorno>),
  }
}
