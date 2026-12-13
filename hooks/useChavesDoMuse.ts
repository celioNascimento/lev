'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { criarChaveAcao, revogarChaveAcao } from '@/app/seguranca/muse/acoes'
import type { EscopoDaChave } from '@/lib/muse/agenda-pedidos'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

export type AcoesDasChaves = { criar: typeof criarChaveAcao; revogar: typeof revogarChaveAcao }
export const ACOES_DAS_CHAVES: AcoesDasChaves = { criar: criarChaveAcao, revogar: revogarChaveAcao }

// Gerar uma chave e revogar outra. A chave nova fica SÓ neste estado (memória da tela): não vai para URL, armazenamento nem cache,
// e some assim que a pessoa toca em "Já guardei a chave" ou sai da tela.
export function useChavesDoMuse(acoes: AcoesDasChaves) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  // Começa sempre em "só leitura": dar poder de agenda exige marcar de propósito.
  const [escopo, setEscopo] = useState<EscopoDaChave>('leitura')
  const [chaveNova, setChaveNova] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function criar() {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(acoes.criar(nome, escopo))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      setChaveNova(r.chave)
      setNome('')
      setEscopo('leitura')
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  async function revogar() {
    if (ocupado || confirmando === null) return
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(acoes.revogar(confirmando))
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      setConfirmando(null)
      router.refresh()
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  return {
    nome,
    setNome,
    escopo,
    setEscopo,
    chaveNova,
    esquecerChave: () => setChaveNova(null),
    confirmando,
    pedirRevogar: (id: string) => {
      if (!ocupado) {
        setErro(null)
        setConfirmando(id)
      }
    },
    cancelarRevogar: () => {
      if (!ocupado) setConfirmando(null)
    },
    ocupado,
    erro,
    criar,
    revogar,
  }
}
