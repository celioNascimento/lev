'use client'

import { ACOES_DO_CONSENTIMENTO, useConsentimento, type AcoesDoConsentimento } from '@/hooks/useConsentimento'
import { EXPLICACAO_DA_PERMISSAO, PERMISSOES, ROTULO_DA_PERMISSAO } from '@/lib/mcp/permissao'

type Props = { authorizationId: string; cliente: string; host: string; aviso: string | null; reconectando: boolean; acoes?: AcoesDoConsentimento } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'

export const NUNCA_SAI = 'Nunca sai do Levia: compras escondidas como presente, dados dos filhos, valores de investimentos e a CNH.'

// A tela de consentimento: quem pede, para onde a pessoa volta, o que escolher e os dois botões. Só mostra o que o hook devolve.
export function ConsentimentoDoCliente({ authorizationId, cliente, host, aviso, reconectando, acoes = ACOES_DO_CONSENTIMENTO }: Props) {
  const c = useConsentimento(authorizationId, acoes)

  return (
    <section aria-label="Pedido de conexão" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="break-words text-xl font-semibold text-zinc-900">{cliente} quer acessar o seu Levia</p>
        <p className="text-base text-zinc-600">
          Depois da sua resposta, você volta para <span className="font-medium text-zinc-900">{host}</span>.
        </p>
        {reconectando && <p className="text-sm text-zinc-600">Já existe uma conexão com este aplicativo. A sua escolha agora substitui a anterior.</p>}
      </div>

      {aviso && (
        <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-900">
          {aviso}
        </p>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-base font-medium text-zinc-900">O que ele pode fazer</legend>
        {PERMISSOES.map((p) => (
          <label key={p} className="flex cursor-pointer gap-3 rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
            <input type="radio" name="permissao" value={p} checked={c.permissao === p} onChange={() => c.setPermissao(p)} disabled={c.ocupado} className="mt-1 size-5" />
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-medium text-zinc-900">{ROTULO_DA_PERMISSAO[p]}</span>
              <span className="text-sm text-zinc-600">{EXPLICACAO_DA_PERMISSAO[p]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="text-sm text-zinc-600">{NUNCA_SAI} Você desliga quando quiser em Configurações, Aplicativos conectados.</p>

      {c.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {c.erro}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={c.ocupado} onClick={() => void c.aprovar()} className={`${classeBotao} bg-lev-azul text-white`}>
          {c.ocupado ? 'Aguarde…' : 'Permitir'}
        </button>
        <button type="button" disabled={c.ocupado} onClick={() => void c.recusar()} className={`${classeBotao} border border-zinc-300 text-zinc-900`}>
          Recusar
        </button>
      </div>
    </section>
  )
}
