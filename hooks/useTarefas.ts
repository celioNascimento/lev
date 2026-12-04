'use client'

import { useState } from 'react'
import { apagarTarefaAcao, conferirTarefaAcao, criarTarefaAcao, marcarTarefaAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesTarefas = {
  criar: typeof criarTarefaAcao
  marcar: typeof marcarTarefaAcao
  conferir: typeof conferirTarefaAcao
  apagar: typeof apagarTarefaAcao
}

export const ACOES_TAREFAS: AcoesTarefas = { criar: criarTarefaAcao, marcar: marcarTarefaAcao, conferir: conferirTarefaAcao, apagar: apagarTarefaAcao }

// Estado das tarefas: o formulário de tarefa nova e os toques de marcar, conferir, devolver e apagar.
export function useTarefas(acoes: AcoesTarefas, hoje: string, eu: string) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [materia, setMateria] = useState('')
  const [prazo, setPrazo] = useState(hoje)
  const [responsavelId, setResponsavelId] = useState(eu)
  const [repeteSemanal, setRepeteSemanal] = useState(false)

  async function criar() {
    if (await rodar(() => acoes.criar({ titulo, materia, prazo, repeteSemanal, responsavelId }) as Promise<Retorno>)) {
      setTitulo(''); setMateria(''); setRepeteSemanal(false); setAberto(false)
    }
  }

  return {
    aberto, setAberto, titulo, setTitulo, materia, setMateria, prazo, setPrazo, responsavelId, setResponsavelId, repeteSemanal, setRepeteSemanal,
    erro, setErro, ocupado, criar,
    marcar: (id: string, feita: boolean) => rodar(() => acoes.marcar({ id, feita }) as Promise<Retorno>),
    conferir: (id: string) => rodar(() => acoes.conferir(id) as Promise<Retorno>),
    apagar: (id: string) => rodar(() => acoes.apagar(id) as Promise<Retorno>),
  }
}
