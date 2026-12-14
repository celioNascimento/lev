'use client'

import Link from 'next/link'
import { NomeBanco } from '@/components/NomeBanco'
import { useContasOcultas } from '@/hooks/useContasOcultas'
import { ROTAS_CONFIG } from '@/lib/configuracoes'
import { visiveis } from '@/lib/contas-visiveis'
import { formatarReais } from '@/lib/financas/formatar'
import { corDaConta, inicialDaConta } from '@/lib/financas/conta-visual'
import type { ContaCorrente } from '@/services/financas-repo'

type Props = { contas: ContaCorrente[]; mes: string; total: number }

// A lista de contas do card "Contas" e a linha Total. Mostra só as contas que a pessoa escolheu (Configurações → "Contas que aparecem");
// o Total soma todas, escondidas ou não, e diz quantas estão escondidas. Antes de ler a escolha (primeira pintura) a lista fica invisível,
// ocupando o mesmo espaço, para não piscar com todas as contas.
export function ListaContas({ contas, mes, total }: Props) {
  const { pronto, ocultas } = useContasOcultas()
  const lista = visiveis(contas, ocultas)
  const escondidas = contas.length - lista.length

  return (
    <div className={pronto ? undefined : 'invisible'}>
      {lista.length === 0 ? (
        <p className="mt-2 text-base text-zinc-600">Nenhuma conta aparece aqui. Escolha quais em Configurações.</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {lista.map((c) => (
            <li key={c.id} className="flex items-center gap-1">
              <Link href={`/contas/extrato?conta=${c.id}&mes=${mes}`} aria-label={`Ver extrato de ${c.nome}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-1.5">
                <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full text-base font-semibold ${corDaConta(c.nome)}`}>
                  {inicialDaConta(c.nome)}
                </span>
                <span className="min-w-0 flex-1 truncate text-base text-zinc-900">
                  {c.nome}
                  {c.finalNumero && <span className="text-sm text-zinc-500"> final {c.finalNumero}</span>}
                </span>
                <span className={`whitespace-nowrap text-base font-semibold tabular-nums ${c.saldo < 0 ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(c.saldo)}</span>
              </Link>
              <NomeBanco nome={c.nome} original={c.nomeOriginal ?? c.nome} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center justify-between rounded-xl bg-zinc-100 px-4 py-2.5">
        <span className="text-base font-medium text-zinc-900">Total</span>
        <span className={`text-base font-semibold tabular-nums ${total < 0 ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(total)}</span>
      </div>
      {escondidas > 0 && (
        <p className="mt-2 text-sm text-zinc-600">
          O total inclui {escondidas === 1 ? '1 conta escondida' : `${escondidas} contas escondidas`}.{' '}
          <Link href={ROTAS_CONFIG.contasQueAparecem} className="font-medium text-lev-destaque">
            Mudar
          </Link>
        </p>
      )}
    </div>
  )
}
