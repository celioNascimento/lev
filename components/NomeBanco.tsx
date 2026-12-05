'use client'

import { Pencil } from 'lucide-react'
import { useId, useState } from 'react'
import { salvarApelidoBancoAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useAlternar } from '@/hooks/useAlternar'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }
type Acao = (d: { original: string; apelido: string }) => Promise<Resposta>
type Props = { nome: string; original: string; acao?: Acao }

// Lápis ao lado do nome do banco: abre uma janela para trocar o nome exibido. Vazio volta ao nome que o banco informa.
export function NomeBanco({ nome, original, acao = salvarApelidoBancoAcao as Acao }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const titulo = useId()
  const [apelido, setApelido] = useState(nome === original ? '' : nome)
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (await enviar({ original, apelido })) fechar()
  }

  return (
    <>
      <button type="button" onClick={abrir} aria-label={`Renomear ${nome}`} aria-haspopup="dialog" className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-zinc-500">
        <Pencil aria-hidden size={18} />
      </button>
      {aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <form onSubmit={salvar} role="dialog" aria-modal="true" aria-labelledby={titulo} className="w-full rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id={titulo} className="text-xl font-medium text-zinc-900">Nome do banco</h2>
            <label className="mt-3 block text-base text-zinc-800">
              Como aparece no Levia
              <span className="block break-words text-sm text-zinc-600">Nome no banco: {original}</span>
              <input value={apelido} onChange={(e) => setApelido(e.target.value)} maxLength={30} placeholder="Ex.: Nubank" className={campo} />
            </label>
            <Mensagem erro={erro} salvou={salvou} />
            <div className="mt-4 flex items-center justify-between gap-3">
              <button type="button" onClick={fechar} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">Cancelar</button>
              <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Salvando…' : 'Salvar nome'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
