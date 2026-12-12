'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { mensagemDeFalha } from '@/lib/com-limite'
import type { TipoLancamento } from '@/lib/financas/manual'
import type { CandidatoBanco } from '@/lib/financas/pares-manual-banco'

type Resposta = { ok: true } | { ok: false; erro: string }
export type CamposLancamento = { contaId: string; tipo: TipoLancamento; valor: string; data: string; descricao: string; grupo: string; nota: string }
export type AcoesLancamento = {
  criar: (c: CamposLancamento) => Promise<Resposta>
  atualizar: (c: CamposLancamento & { id: string }) => Promise<Resposta>
  // Opcional: antes de criar, o banco já trouxe algo parecido? Falha ou lista vazia = lança normalmente.
  parecidos?: (c: Pick<CamposLancamento, 'contaId' | 'tipo' | 'valor' | 'data'>) => Promise<CandidatoBanco[]>
}

// Estado do formulário de lançamento manual: campos, envio, erro. Criar limpa o que foi digitado; editar avisa quem chamou.
// Ao criar, se o banco já trouxe um lançamento parecido, pergunta antes: "É esse: não lançar" (nada é criado) ou "Não, é outro: lançar".
export function useFormLancamento(inicial: CamposLancamento, acoes: AcoesLancamento, id?: string, aoSalvar?: () => void) {
  const router = useRouter()
  const [campos, setCampos] = useState<CamposLancamento>(inicial)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvou, setSalvou] = useState(false)
  const [parecidos, setParecidos] = useState<CandidatoBanco[] | null>(null)
  const [jaNoBanco, setJaNoBanco] = useState<CandidatoBanco | null>(null)

  const mudar = <K extends keyof CamposLancamento>(k: K, v: CamposLancamento[K]) => { setCampos((c) => ({ ...c, [k]: v })); setSalvou(false); setParecidos(null); setJaNoBanco(null) }

  function limpar() { setCampos({ ...inicial, contaId: campos.contaId, tipo: campos.tipo, data: campos.data }) }

  async function enviar(semAviso = false) {
    if (enviando) return
    setEnviando(true); setErro(null); setSalvou(false); setJaNoBanco(null)
    if (!id && !semAviso && acoes.parecidos) {
      try {
        const achados = await acoes.parecidos({ contaId: campos.contaId, tipo: campos.tipo, valor: campos.valor, data: campos.data })
        if (achados.length > 0) { setParecidos(achados); setEnviando(false); return }
      } catch (e) {
        console.error('falha ao buscar parecidos:', mensagemDeFalha(e))
      }
    }
    setParecidos(null)
    const r = id ? await acoes.atualizar({ ...campos, id }) : await acoes.criar(campos)
    setEnviando(false)
    if (!r.ok) { setErro(r.erro); return }
    router.refresh()
    if (id) { aoSalvar?.(); return }
    limpar()
    setSalvou(true)
  }

  // "É esse: não lançar": nada é criado; o formulário limpa e mostra onde está o lançamento do banco.
  function ehOMesmo(c: CandidatoBanco) { setParecidos(null); setJaNoBanco(c); limpar() }
  function naoEh() { void enviar(true) }
  function fecharAviso() { setParecidos(null) }

  return { campos, mudar, enviando, erro, salvou, enviar: () => enviar(), parecidos, jaNoBanco, ehOMesmo, naoEh, fecharAviso }
}
