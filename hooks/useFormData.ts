'use client'

import { useState } from 'react'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import type { DataDaFamilia } from '@/lib/familia/datas'

// O que a tela manda: texto cru. Quem confere (dia que existe, ano, "nunca no futuro") é o servidor; `null` tira a data.
export type EntradaDaTela = { dia: string; mes: string; ano: string }
export type AcaoDeData = (e: EntradaDaTela | null) => Promise<{ ok: true } | { ok: false; erro: string }>

const texto = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n))

// Estado do formulário de uma data (aniversário de alguém, aniversário de casamento): os três campos, o salvar e o tirar.
export function useFormData(dataAtual: DataDaFamilia | null, acao: AcaoDeData) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [dia, setDiaTexto] = useState(texto(dataAtual?.dia))
  const [mes, setMesTexto] = useState(texto(dataAtual?.mes))
  const [ano, setAnoTexto] = useState(texto(dataAtual?.ano))
  const [aviso, setAviso] = useState<string | null>(null)

  const mudou = dia.trim() !== texto(dataAtual?.dia) || mes !== texto(dataAtual?.mes) || ano.trim() !== texto(dataAtual?.ano)
  const completa = dia.trim() !== '' && mes !== ''

  const editar = (f: () => void) => {
    f()
    setErro(null)
    setAviso(null)
  }

  async function salvar() {
    if (!completa || ocupado) return
    const ok = await rodar(() => acao({ dia: dia.trim(), mes, ano: ano.trim() }))
    if (ok) setAviso('Data salva.')
  }

  async function tirar() {
    if (ocupado) return
    const ok = await rodar(() => acao(null))
    if (ok) {
      setDiaTexto('')
      setMesTexto('')
      setAnoTexto('')
      setAviso('Data removida.')
    }
  }

  return {
    dia,
    mes,
    ano,
    setDia: (v: string) => editar(() => setDiaTexto(v.replace(/\D/g, '').slice(0, 2))),
    setMes: (v: string) => editar(() => setMesTexto(v)),
    setAno: (v: string) => editar(() => setAnoTexto(v.replace(/\D/g, '').slice(0, 4))),
    erro,
    aviso,
    ocupado,
    podeSalvar: completa && mudou && !ocupado,
    salvar,
    tirar,
  }
}
