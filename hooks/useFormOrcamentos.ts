'use client'

import { useMemo, useState } from 'react'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { chaveOrcamento, type LinhaGrupoOrcamento } from '@/lib/financas/orcamentos'
import { validarValor } from '@/lib/financas/validar'

type Resposta = { ok: true } | { ok: false; erro: string }
export type ItemParaSalvar = { grupo: string; sub: string | null; teto: string }
export type AcaoSalvarOrcamentos = (d: { itens: ItemParaSalvar[] }) => Promise<Resposta>

const comoTexto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

// Estado da tela de Orçamentos: cada campo começa com o teto já salvo ou, se não houver, com a sugestão (média arredondada).
// Nada é gravado até tocar em "Confirmar todos"; só vão as linhas novas ou que mudaram.
export function useFormOrcamentos(linhas: LinhaGrupoOrcamento[], acao: AcaoSalvarOrcamentos) {
  const inicial = useMemo(() => {
    const v: Record<string, string> = {}
    for (const l of linhas) {
      v[chaveOrcamento(l.grupo)] = comoTexto(l.salvo ?? l.sugerido)
      for (const s of l.subs) v[chaveOrcamento(l.grupo, s.sub)] = comoTexto(s.salvo ?? s.sugerido)
    }
    return v
  }, [linhas])

  const [digitados, setValores] = useState<Record<string, string>>(inicial)
  // Linhas que chegam depois (incluídas agora) entram com o valor delas; o que já foi digitado vale mais.
  const valores = useMemo(() => ({ ...inicial, ...digitados }), [inicial, digitados])
  const [aviso, setAviso] = useState<string | null>(null)
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)

  // Valor salvo de cada campo, para saber o que mudou.
  const salvos = useMemo(() => {
    const s = new Map<string, number | null>()
    for (const l of linhas) {
      s.set(chaveOrcamento(l.grupo), l.salvo)
      for (const sub of l.subs) s.set(chaveOrcamento(l.grupo, sub.sub), sub.salvo)
    }
    return s
  }, [linhas])

  const pendentes = useMemo(() => {
    const lista: ItemParaSalvar[] = []
    for (const l of linhas) {
      const campos: { sub: string | null }[] = [{ sub: null }, ...l.subs.map((s) => ({ sub: s.sub }))]
      for (const { sub } of campos) {
        const chave = chaveOrcamento(l.grupo, sub)
        const texto = (valores[chave] ?? '').trim()
        if (texto === '') continue
        const lido = validarValor(texto)
        // Valor que não dá para ler segue para o servidor, que diz qual linha está errada.
        if (lido.ok && lido.valor === salvos.get(chave)) continue
        lista.push({ grupo: l.grupo, sub, teto: texto })
      }
    }
    return lista
  }, [linhas, valores, salvos])

  function digitar(grupo: string, sub: string | null, texto: string) {
    setAviso(null)
    setValores((v) => ({ ...v, [chaveOrcamento(grupo, sub)]: texto }))
  }

  function limpar(grupo: string, sub: string | null) {
    setValores((v) => ({ ...v, [chaveOrcamento(grupo, sub)]: '' }))
  }

  async function confirmarTodos() {
    if (pendentes.length === 0) {
      setAviso('Nada novo para salvar.')
      return
    }
    setAviso(null)
    await enviar({ itens: pendentes })
  }

  return { valores, pendentes, digitar, limpar, confirmarTodos, enviando, erro, salvou: salvou && !aviso, aviso }
}
