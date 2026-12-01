'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { desfazerInternaAcao, marcarPessoaDaCasaAcao, marcarSaqueAcao } from '@/app/contas/acoes'
import { botao, campo } from '@/components/camposForm'
import { useAlternar } from '@/hooks/useAlternar'
import { useMarcarInterna, type AcoesInterna } from '@/hooks/useMarcarInterna'
import type { Interna } from '@/lib/financas/interna'

export type LinhaMarcavel = { id: string; descricao: string; interna: Interna | null; saida: boolean; pessoa: string | null }
type Props = { linha: LinhaMarcavel; destinos: { id: string; nome: string }[]; acoes?: AcoesInterna }

const ACOES_REAIS: AcoesInterna = { saque: marcarSaqueAcao, pessoa: marcarPessoaDaCasaAcao, desfazer: desfazerInternaAcao }
const secundario = 'min-h-12 rounded-full px-5 py-3 text-base font-semibold text-lev-destaque ring-1 ring-lev-azul disabled:opacity-60'

// "Isso foi gasto de verdade?": marca a movimentação como dinheiro da casa (saque ou Pix para a casa) ou desfaz.
export function MarcarInterna({ linha, destinos, acoes = ACOES_REAIS }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const titulo = useId()
  const [destino, setDestino] = useState(destinos[0]?.id ?? '')
  const m = useMarcarInterna(linha.id, acoes, fechar)

  return (
    <>
      <button type="button" onClick={abrir} className="min-h-9 rounded-lg text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4">
        {linha.interna ? 'Desfazer marca' : 'Não foi gasto?'}
        <span className="sr-only"> em {linha.descricao}</span>
      </button>

      {aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id={titulo} className="text-xl font-medium text-zinc-900">{linha.interna ? 'Desfazer a marca?' : 'Esse dinheiro continuou com você?'}</h2>
            <p className="mt-1 truncate text-base text-zinc-600">{linha.descricao}</p>

            {linha.interna ? (
              <p className="mt-4 text-base text-zinc-800">
                {linha.interna === 'pessoa'
                  ? `Os Pix com ${linha.pessoa ?? 'essa pessoa'} não contam como gasto. Se desfizer, voltam a contar.`
                  : 'Este saque não conta como gasto e a entrada foi criada na conta Dinheiro. Se desfizer, a entrada é apagada e o saque volta a contar como gasto.'}
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-5">
                {linha.saida && (
                  <section aria-label="Saque">
                    <h3 className="text-base font-semibold text-zinc-900">Foi um saque</h3>
                    {destinos.length === 0 ? (
                      <p className="mt-1 text-base text-zinc-600">
                        Crie antes uma conta, como Dinheiro, em <Link href="/contas/lancamento" className="font-semibold text-lev-destaque underline">Lançar à mão</Link>.
                      </p>
                    ) : (
                      <>
                        <p className="mt-1 text-base text-zinc-600">Deixa de contar como gasto e o mesmo valor entra na conta que você escolher.</p>
                        <label className="mt-2 block text-base text-zinc-800">
                          Conta que recebeu o dinheiro
                          <select value={destino} onChange={(e) => setDestino(e.target.value)} className={campo}>
                            {destinos.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
                          </select>
                        </label>
                        <button type="button" disabled={m.enviando || !destino} onClick={() => void m.marcarSaque(destino)} className={`mt-3 w-full ${botao}`}>
                          {m.enviando ? 'Salvando…' : 'Marcar como saque'}
                        </button>
                      </>
                    )}
                  </section>
                )}
                {linha.pessoa && (
                  <section aria-label="Pessoa da casa">
                    <h3 className="text-base font-semibold text-zinc-900">{linha.saida ? 'É Pix para' : 'É Pix de'} {linha.pessoa}, da casa</h3>
                    <p className="mt-1 text-base text-zinc-600">Todos os Pix com esse nome deixam de contar como gasto. Você pode desfazer quando quiser.</p>
                    <button type="button" disabled={m.enviando} onClick={() => void m.marcarPessoa()} className={`mt-3 w-full ${secundario}`}>
                      {m.enviando ? 'Salvando…' : `Marcar ${linha.pessoa} como da casa`}
                    </button>
                  </section>
                )}
                {!linha.saida && !linha.pessoa && <p className="text-base text-zinc-600">Não encontrei o nome de uma pessoa nesta entrada. Só saques e Pix com nome podem ser marcados.</p>}
              </div>
            )}

            {m.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{m.erro}</p>}

            <div className="mt-5 flex flex-col gap-2">
              {linha.interna && (
                <button type="button" disabled={m.enviando} onClick={() => void m.desfazer()} className={botao}>
                  {m.enviando ? 'Salvando…' : 'Desfazer'}
                </button>
              )}
              <button type="button" onClick={() => { m.limparErro(); fechar() }} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
