'use client'

import { ACOES_CONSENTIMENTO, useConsentimentoDaConexao, type AcoesConsentimento } from '@/hooks/useConsentimentoDaConexao'
import { ROTULO_DO_CONSENTIMENTO, TEXTO_OPEN_FINANCE, type EstadoDoConsentimento } from '@/lib/legal/open-finance'

type Props = { conexaoId: string; estado: EstadoDoConsentimento; acoes?: AcoesConsentimento } // `acoes`: gancho para teste

// A autorização do Open Finance de um banco conectado (LGPD): ver se está registrada, registrar (ou voltar a dar) e retirar.
// Retirar pausa a leitura; os dados já lidos continuam.
export function ConsentimentoDaConexao({ conexaoId, estado, acoes = ACOES_CONSENTIMENTO }: Props) {
  const c = useConsentimentoDaConexao(conexaoId, acoes)
  return (
    <div className="mt-1">
      <p className="text-sm text-zinc-600">{ROTULO_DO_CONSENTIMENTO[estado]}</p>

      {estado === 'registrado' && !c.confirmando && (
        <button type="button" onClick={() => c.setConfirmando(true)} className="min-h-12 text-sm font-medium text-red-800 underline">
          Retirar autorização
        </button>
      )}
      {estado === 'registrado' && c.confirmando && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-zinc-700">{TEXTO_OPEN_FINANCE.retirarPergunta}</span>
          <button type="button" disabled={c.ocupado} onClick={() => void c.retirar()} className="min-h-12 text-sm font-medium text-red-800 underline disabled:opacity-60">
            {c.ocupado ? 'Retirando…' : 'Sim, retirar'}
          </button>
          <button type="button" onClick={() => c.setConfirmando(false)} className="min-h-12 text-sm text-zinc-700 underline">Cancelar</button>
        </div>
      )}

      {estado !== 'registrado' && (
        <div className="mt-1 flex flex-col gap-2">
          <label className="flex items-start gap-3 text-sm text-zinc-900">
            <input type="checkbox" checked={c.aceito} onChange={(e) => c.setAceito(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-zinc-300" />
            <span>{TEXTO_OPEN_FINANCE.caixa}</span>
          </label>
          <button type="button" disabled={c.ocupado} onClick={() => void c.registrar()} className="min-h-12 self-start text-sm font-medium text-lev-destaque underline disabled:opacity-60">
            {c.ocupado ? 'Registrando…' : estado === 'retirado' ? 'Autorizar e voltar a ler' : 'Registrar minha autorização'}
          </button>
        </div>
      )}
      {c.erro && <p role="alert" className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{c.erro}</p>}
    </div>
  )
}
