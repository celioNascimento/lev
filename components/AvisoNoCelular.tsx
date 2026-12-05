'use client'

import { ACOES_AVISO_NO_CELULAR, useAvisoNoCelular, type AcoesAvisoNoCelular } from '@/hooks/useAvisoNoCelular'

const botaoPrincipal = 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white disabled:opacity-60'
const botaoSecundario = 'min-h-11 rounded-full border border-zinc-300 px-4 text-base font-semibold text-zinc-800 disabled:opacity-60'

// Cartão da aba Pagar: liga o aviso no celular (às 8h, só o nome das contas). Some se este navegador não faz aviso
// ou se o servidor ainda não tem as chaves (NEXT_PUBLIC_VAPID_PUBLIC_KEY).
export function AvisoNoCelular({ chavePublica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, acoes = ACOES_AVISO_NO_CELULAR }: { chavePublica?: string; acoes?: AcoesAvisoNoCelular }) {
  const a = useAvisoNoCelular(chavePublica, acoes)
  if (a.estado === 'verificando' || a.estado === 'indisponivel') return null
  return (
    <section aria-label="Avisos no celular" className="rounded-2xl bg-lev-card px-4 py-3 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-base font-semibold text-zinc-900">Avisos no celular</h2>
      {a.estado === 'bloqueado' ? (
        <p className="mt-1 text-base text-zinc-700">As notificações do Levia estão bloqueadas neste celular. Para ligar o aviso, libere-as nas configurações do navegador.</p>
      ) : (
        <>
          <p className="mt-1 text-base text-zinc-700">
            {a.estado === 'ligado'
              ? 'Ligado neste celular. Às 8h você recebe o nome das contas que vencem hoje, amanhã ou estão atrasadas.'
              : 'Receba às 8h o nome das contas que vencem hoje, amanhã ou estão atrasadas. Sem valores na tela bloqueada.'}
          </p>
          <div className="mt-2">
            {a.estado === 'ligado' ? (
              <button type="button" disabled={a.ocupado} onClick={() => void a.desligar()} className={botaoSecundario}>Desligar avisos</button>
            ) : (
              <button type="button" disabled={a.ocupado} onClick={() => void a.ligar()} className={botaoPrincipal}>Ligar avisos</button>
            )}
          </div>
        </>
      )}
      {a.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{a.erro}</p>}
    </section>
  )
}
