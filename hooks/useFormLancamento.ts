'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { TipoLancamento } from '@/lib/financas/manual'

type Resposta = { ok: true } | { ok: false; erro: string }
export type CamposLancamento = { contaId: string; tipo: TipoLancamento; valor: string; data: string; descricao: string; grupo: string; nota: string }
export type AcoesLancamento = {
  criar: (c: CamposLancamento) => Promise<Resposta>
  atualizar: (c: CamposLancamento & { id: string }) => Promise<Resposta>
}

// Estado do formulário de lançamento manual: campos, envio, erro. Criar limpa o que foi digitado; editar avisa quem chamou.
export function useFormLancamento(inicial: CamposLancamento, acoes: AcoesLancamento, id?: string, aoSalvar?: () => void) {
  const router = useRouter()
  const [campos, setCampos] = useState<CamposLancamento>(inicial)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvou, setSalvou] = useState(false)

  const mudar = <K extends keyof CamposLancamento>(k: K, v: CamposLancamento[K]) => { setCampos((c) => ({ ...c, [k]: v })); setSalvou(false) }

  async function enviar() {
    if (enviando) return
    setEnviando(true); setErro(null); setSalvou(false)
    const r = id ? await acoes.atualizar({ ...campos, id }) : await acoes.criar(campos)
    setEnviando(false)
    if (!r.ok) { setErro(r.erro); return }
    router.refresh()
    if (id) { aoSalvar?.(); return }
    setCampos({ ...inicial, contaId: campos.contaId, tipo: campos.tipo, data: campos.data })
    setSalvou(true)
  }
  return { campos, mudar, enviando, erro, salvou, enviar }
}
