'use client'

import { useState } from 'react'
import { pedirAlteracaoAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { TipoDePedido } from '@/lib/quadro/pedidos'

export type AcoesAlteracao = { pedir: typeof pedirAlteracaoAcao }
export const ACOES_ALTERACAO: AcoesAlteracao = { pedir: pedirAlteracaoAcao }

type Tipo = Exclude<TipoDePedido, 'novo'>
type Inicial = { compromissoId: string; dia: string; horaInicio: string | null; local: string | null }

// O filho liberado pede para mudar ou cancelar um compromisso dele: abre o formulário, escolhe e envia. Quem decide são os pais (pelos pedidos).
export function usePedirAlteracao(acoes: AcoesAlteracao, inicial: Inicial) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [tipo, setTipo] = useState<Tipo>('mudar')
  const [dia, setDia] = useState(inicial.dia)
  const [horaInicio, setHoraInicio] = useState(inicial.horaInicio ?? '')
  const [local, setLocal] = useState(inicial.local ?? '')
  const [recado, setRecado] = useState('')

  function abrir() {
    setErro(null); setEnviado(false); setAberto(true)
  }
  function fechar() {
    setErro(null); setAberto(false)
  }

  async function enviar() {
    // Cancelar só precisa saber qual ocorrência; mudar leva o novo dia, hora e local.
    const dados = tipo === 'cancelar'
      ? { tipo, compromissoId: inicial.compromissoId, dia: inicial.dia, recado }
      : { tipo, compromissoId: inicial.compromissoId, dia, horaInicio, local, recado }
    if (await rodar(() => acoes.pedir(dados))) {
      setAberto(false); setEnviado(true); setRecado('')
    }
  }

  return { aberto, abrir, fechar, enviado, tipo, setTipo, dia, setDia, horaInicio, setHoraInicio, local, setLocal, recado, setRecado, erro, ocupado, enviar }
}
