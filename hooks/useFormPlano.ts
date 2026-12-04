'use client'

import { useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { PlanoVisto } from '@/lib/veiculos/manutencao-tela'

type Resposta = { ok: true } | { ok: false; erro: string }
export type DadosEdicaoPlano = { veiculoId: string; id: string; nome: string; aCadaKm: string; aCadaMeses: string }
export type AcoesPlano = { atualizar: (d: DadosEdicaoPlano) => Promise<Resposta> }

const texto = (n: number | null) => (n === null ? '' : String(n))

// Estado da edição de um item de manutenção (nome e intervalo).
export function useFormPlano({ veiculoId, plano, acoes, aoSalvar }: { veiculoId: string; plano: PlanoVisto; acoes: AcoesPlano; aoSalvar?: () => void }) {
  const [nome, setNome] = useState(plano.nome)
  const [km, setKm] = useState(texto(plano.aCadaKm))
  const [meses, setMeses] = useState(texto(plano.aCadaMeses))
  const envio = useEnvioSaude((d: DadosEdicaoPlano) => acoes.atualizar(d))
  async function enviar() {
    const ok = await envio.enviar({ veiculoId, id: plano.id, nome, aCadaKm: km, aCadaMeses: meses })
    if (ok) aoSalvar?.()
  }
  return { nome, setNome, km, setKm, meses, setMeses, enviando: envio.enviando, erro: envio.erro, enviar }
}
