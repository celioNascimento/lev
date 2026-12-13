'use client'

import { ChavesDeAviso } from '@/components/ChavesDeAviso'
import { ACOES_AVISO_NO_CELULAR, useAvisoNoCelular, type AcoesAvisoNoCelular } from '@/hooks/useAvisoNoCelular'
import type { SalvarPreferenciaDeAviso } from '@/hooks/usePreferenciasDeAviso'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { ChaveDeAviso } from '@/services/avisos-preferencias'

const botaoPrincipal = 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white disabled:opacity-60'
const botaoSecundario = 'min-h-11 rounded-full border border-zinc-300 px-4 text-base font-semibold text-zinc-800 disabled:opacity-60'

type Props = {
  chavePublica?: string
  acoes?: AcoesAvisoNoCelular
  // As três chaves (por pessoa). Sem `preferencias`/`chaves`, o cartão só liga e desliga o aviso neste celular.
  preferencias?: PreferenciasDeAviso
  chaves?: ChaveDeAviso[]
  salvar?: SalvarPreferenciaDeAviso
  // Na tela de Configurações o cartão aparece mesmo se ESTE navegador não faz aviso (as chaves valem para os outros celulares da pessoa).
  semprePresente?: boolean
}

// Cartão "Avisos no celular": liga o aviso NESTE celular (por celular) e escolhe o que receber (por pessoa).
// Some se este navegador não faz aviso ou se o servidor ainda não tem as chaves (NEXT_PUBLIC_VAPID_PUBLIC_KEY), salvo `semprePresente`.
export function AvisoNoCelular({ chavePublica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, acoes = ACOES_AVISO_NO_CELULAR, preferencias, chaves, salvar, semprePresente = false }: Props) {
  const a = useAvisoNoCelular(chavePublica, acoes)
  if (a.estado === 'verificando') return null
  if (a.estado === 'indisponivel' && !semprePresente) return null
  const comChaves = Boolean(preferencias && chaves && chaves.length > 0)
  const oQue = chaves && !chaves.includes('contas') ? 'dos compromissos' : 'das contas e dos compromissos'
  // Valores no aviso dependem da chave "Mostrar valores" (só adulto a tem). Sem as chaves na tela, o cartão aponta para onde ela fica.
  const sobreValores = chaves
    ? chaves.includes('valores') ? 'Os valores só aparecem se "Mostrar valores" estiver ligado.' : 'Os avisos chegam sem valores.'
    : 'Os valores aparecem conforme "Mostrar valores", em Configurações › Avisos no celular.'
  return (
    <section aria-label="Avisos no celular" className="rounded-2xl bg-lev-card px-4 py-3 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-base font-semibold text-zinc-900">Avisos no celular</h2>
      {a.estado === 'indisponivel' ? (
        <p className="mt-1 text-base text-zinc-700">Este navegador não recebe avisos. Para receber, abra o Levia no seu celular e ligue o aviso lá.</p>
      ) : a.estado === 'bloqueado' ? (
        <p className="mt-1 text-base text-zinc-700">As notificações do Levia estão bloqueadas neste celular. Para ligar o aviso, libere-as nas configurações do navegador.</p>
      ) : (
        <>
          <p className="mt-1 text-base text-zinc-700">
            {a.estado === 'ligado'
              ? `Ligado neste celular. ${sobreValores}`
              : `Receba neste celular o aviso ${oQue}. ${sobreValores}`}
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
      {comChaves && preferencias && chaves && <ChavesDeAviso inicial={preferencias} chaves={chaves} salvar={salvar} />}
      {comChaves && a.estado !== 'ligado' && <p className="mt-2 text-sm text-zinc-600">Os avisos só chegam em celulares onde o aviso estiver ligado.</p>}
      {a.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{a.erro}</p>}
    </section>
  )
}
