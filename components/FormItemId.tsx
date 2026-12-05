'use client'

import { guardarItemIdAcao } from '@/app/contas/acoes'
import { botao } from '@/components/camposForm'
import { TEXTO_OPEN_FINANCE } from '@/lib/legal/open-finance'
import { useGuardarItemId, type AcaoGuardarItemId } from '@/hooks/useGuardarItemId'

type Props = { acao?: AcaoGuardarItemId } // gancho para teste

// Cola o Item ID do banco conectado no dashboard do Pluggy, em vez de mexer nas variáveis da Vercel.
export function FormItemId({ acao = guardarItemIdAcao }: Props) {
  const { itemId, setItemId, aceite, setAceite, erro, guardou, ocupado, guardar } = useGuardarItemId(acao)
  return (
    <form
      className="mt-4 border-t border-zinc-100 pt-3"
      onSubmit={(e) => {
        e.preventDefault()
        void guardar()
      }}
    >
      <label htmlFor="item-id" className="text-base text-zinc-900">Já tem o Item ID?</label>
      <p className="text-sm text-zinc-600">Cole o Item ID, ou o endereço inteiro da página do dashboard. O Levia confere no Pluggy antes de guardar.</p>
      <input
        id="item-id"
        value={itemId}
        onChange={(e) => setItemId(e.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        inputMode="text"
        placeholder="e062ab2b-9006-45e8-b689-defabba53647"
        className="mt-2 min-h-12 w-full rounded-xl border border-zinc-300 px-3 text-base text-zinc-900"
      />
      <label className="mt-3 flex items-start gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 rounded border-zinc-300" />
        <span>{TEXTO_OPEN_FINANCE.caixa}</span>
      </label>
      <p className="mt-1 text-sm text-zinc-600">{TEXTO_OPEN_FINANCE.explicacao}</p>
      <button type="submit" disabled={ocupado} className={`${botao} mt-2`}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      {guardou && <p role="status" className="mt-2 text-base text-lev-verde">Guardado. O Levia já está lendo o banco; você pode fechar a tela.</p>}
    </form>
  )
}
