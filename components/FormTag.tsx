'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apagarTagAcao, atualizarTagAcao, criarTagAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { Tag } from '@/lib/financas/tags'

type Resposta = { ok: true } | { ok: false; erro: string }
type Dados = { nome: string; foraDaMedia: boolean; inicio: string; fim: string }

// Formulário da tag: serve para criar (sem `tag`) e para ajustar (com `tag`). Período vazio = sem sugestão de compras.
export function FormTag({ tag, acao }: { tag?: Tag; acao?: (d: Dados) => Promise<Resposta> }) {
  const [d, setD] = useState<Dados>({ nome: tag?.nome ?? '', foraDaMedia: tag?.foraDaMedia ?? false, inicio: tag?.inicio ?? '', fim: tag?.fim ?? '' })
  const enviarAcao = acao ?? ((dados: Dados) => (tag ? atualizarTagAcao({ tagId: tag.id, ...dados }) : criarTagAcao(dados)))
  const { enviando, erro, salvou, enviar } = useEnvioSaude(enviarAcao)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if ((await enviar(d)) && !tag) setD({ nome: '', foraDaMedia: false, inicio: '', fim: '' })
      }}
    >
      <label className="block text-base text-zinc-800">
        Nome da tag
        <input value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} maxLength={40} placeholder="Ex.: Viagem Gramado" className={campo} />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Primeiro dia
          <input type="date" value={d.inicio} onChange={(e) => setD({ ...d, inicio: e.target.value })} className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Último dia
          <input type="date" value={d.fim} onChange={(e) => setD({ ...d, fim: e.target.value })} className={campo} />
        </label>
      </div>
      <p className="mt-1 text-sm text-zinc-600">Opcional. Com as datas, o Levia sugere as compras do período e você confirma.</p>
      <label className="mt-3 flex min-h-11 items-start gap-3 text-base text-zinc-800">
        <input type="checkbox" checked={d.foraDaMedia} onChange={(e) => setD({ ...d, foraDaMedia: e.target.checked })} className="mt-1 size-5" />
        <span>
          Fora da média
          <span className="block text-sm text-zinc-600">O gasto continua no mês e no total, mas não entra nas médias nem nos tetos sugeridos.</span>
        </span>
      </label>
      <Mensagem erro={erro} salvou={salvou} />
      <button type="submit" disabled={enviando} className={`mt-3 ${botao}`}>
        {enviando ? 'Salvando…' : tag ? 'Salvar tag' : 'Criar tag'}
      </button>
    </form>
  )
}

export function BotaoApagarTag({ tag, acao = apagarTagAcao }: { tag: Tag; acao?: (d: { tagId: string }) => Promise<Resposta> }) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState(false)
  const { enviando, erro, enviar } = useEnvioSaude(acao)
  if (!confirmando) {
    return (
      <button type="button" onClick={() => setConfirmando(true)} className="min-h-11 text-base font-semibold text-lev-vermelho">
        Apagar a tag
      </button>
    )
  }
  return (
    <div>
      <p className="text-base text-zinc-800">Apagar &quot;{tag.nome}&quot;? As compras continuam onde estão; só a tag some.</p>
      {erro && <p role="alert" className="mt-2 text-base text-red-800">{erro}</p>}
      <div className="mt-2 flex gap-3">
        <button
          type="button"
          disabled={enviando}
          onClick={async () => {
            if (await enviar({ tagId: tag.id })) router.push('/contas/tags')
          }}
          className="min-h-11 rounded-full bg-lev-vermelho px-5 text-base font-semibold text-white disabled:opacity-60"
        >
          {enviando ? 'Apagando…' : 'Apagar'}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 px-3 text-base font-semibold text-lev-destaque">
          Cancelar
        </button>
      </div>
    </div>
  )
}
