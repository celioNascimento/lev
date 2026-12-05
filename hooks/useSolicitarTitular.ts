'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { abrirSolicitacaoAcao } from '@/app/titular/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { ERRO_SOLICITACAO_TIPO, ERRO_SOLICITACAO_VAZIA, type TipoDeSolicitacao } from '@/lib/privacidade/solicitacoes'

export type AcoesTitular = { abrir: typeof abrirSolicitacaoAcao }
export const ACOES_TITULAR: AcoesTitular = { abrir: abrirSolicitacaoAcao }

// Abrir um pedido do titular: tipo, texto e, se a pessoa tem filhos, de quem são os dados. O servidor confere tudo de novo.
export function useSolicitarTitular(acoes: AcoesTitular) {
  const router = useRouter()
  const [tipo, setTipo] = useState<TipoDeSolicitacao | ''>('')
  const [descricao, setDescricao] = useState('')
  const [emNomeDe, setEmNomeDe] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviado, setEnviado] = useState(false)

  async function abrir() {
    if (ocupado) return
    setErro(null)
    setEnviado(false)
    if (tipo === '') return setErro(ERRO_SOLICITACAO_TIPO)
    if (descricao.trim() === '') return setErro(ERRO_SOLICITACAO_VAZIA)
    setOcupado(true)
    try {
      const r = await comLimite(acoes.abrir({ tipo, descricao, emNomeDe: emNomeDe || null }))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      setTipo('')
      setDescricao('')
      setEmNomeDe('')
      setEnviado(true)
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  return { tipo, setTipo, descricao, setDescricao, emNomeDe, setEmNomeDe, ocupado, erro, enviado, abrir }
}
