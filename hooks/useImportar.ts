'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Previa, Resposta, Resultado } from '@/services/importacao'

export type ArquivoEscolhido = { name: string; size: number; text: () => Promise<string> }
type ArquivoLido = { nome: string; texto: string }

export type AcoesImportar = {
  previa: (e: { contaId: string; arquivos: ArquivoLido[] }) => Promise<Resposta<Previa>>
  confirmar: (e: { contaId: string; arquivos: ArquivoLido[]; mesesFatura: Record<string, string> }) => Promise<Resposta<Resultado[]>>
}

export type Fase = 'escolher' | 'lendo' | 'previa' | 'gravando' | 'feito'

const MAX_BYTES = 2_000_000
const MAX_ARQUIVOS = 15

// Estado da tela de importar: conta, arquivos lidos no aparelho, prévia vinda do servidor e confirmação.
// O servidor não guarda a prévia: ao confirmar, ele lê os mesmos arquivos de novo.
export function useImportar(contaInicial: string, acoes: AcoesImportar) {
  const router = useRouter()
  const [contaId, setContaId] = useState(contaInicial)
  const [fase, setFase] = useState<Fase>('escolher')
  const [arquivos, setArquivos] = useState<ArquivoLido[]>([])
  const [previa, setPrevia] = useState<Previa | null>(null)
  const [meses, setMeses] = useState<Record<string, string>>({})
  const [resultado, setResultado] = useState<Resultado[]>([])
  const [erro, setErro] = useState<string | null>(null)

  function recomecar() {
    setFase('escolher'); setArquivos([]); setPrevia(null); setMeses({}); setResultado([]); setErro(null)
  }

  function mudarConta(id: string) {
    setContaId(id)
    recomecar()
  }

  async function escolher(escolhidos: ArquivoEscolhido[]) {
    if (escolhidos.length === 0) return
    setErro(null)
    if (escolhidos.length > MAX_ARQUIVOS) { setErro(`Escolha até ${MAX_ARQUIVOS} arquivos por vez.`); return }
    const grande = escolhidos.find((f) => f.size > MAX_BYTES)
    if (grande) { setErro(`O arquivo "${grande.name}" é grande demais para um extrato.`); return }
    setFase('lendo')
    try {
      const lidos = await Promise.all(escolhidos.map(async (f) => ({ nome: f.name, texto: await f.text() })))
      const r = await acoes.previa({ contaId, arquivos: lidos })
      if (!r.ok) { setErro(r.erro); setFase('escolher'); return }
      setArquivos(lidos)
      setPrevia(r.dados)
      setMeses(Object.fromEntries(r.dados.arquivos.flatMap((a) => (a.mesFatura ? [[a.nome, a.mesFatura]] : []))))
      setFase('previa')
    } catch {
      setErro('Não consegui ler os arquivos. Tente de novo.')
      setFase('escolher')
    }
  }

  const mudarMes = (nome: string, mes: string) => setMeses((m) => ({ ...m, [nome]: mes }))

  // Há algo novo para gravar e nenhum arquivo de cartão está sem o mês da fatura.
  const podeConfirmar =
    previa !== null &&
    previa.arquivos.some((a) => a.novas.length > 0) &&
    previa.arquivos.every((a) => a.novas.length === 0 || previa.contaTipo === 'BANK' || /^\d{4}-(0[1-9]|1[0-2])$/.test(meses[a.nome] ?? ''))

  async function confirmar() {
    if (fase !== 'previa' || !podeConfirmar) return
    setFase('gravando'); setErro(null)
    const r = await acoes.confirmar({ contaId, arquivos, mesesFatura: meses })
    if (!r.ok) { setErro(r.erro); setFase('previa'); return }
    setResultado(r.dados)
    setFase('feito')
    router.refresh()
  }

  return { contaId, mudarConta, fase, previa, meses, mudarMes, resultado, erro, escolher, confirmar, podeConfirmar, recomecar }
}
