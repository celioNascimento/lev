'use client'

import { removerOrcamentoAcao, removerOrcamentoSubAcao, salvarOrcamentosAcao } from '@/app/contas/acoes'
import { botao, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { useFormOrcamentos, type AcaoSalvarOrcamentos } from '@/hooks/useFormOrcamentos'
import { formatarReais } from '@/lib/financas/formatar'
import { chaveOrcamento, type LinhaGrupoOrcamento } from '@/lib/financas/orcamentos'

type Acao<T> = (d: T) => Promise<{ ok: true } | { ok: false; erro: string }>

type Props = {
  linhas: LinhaGrupoOrcamento[]
  acao?: AcaoSalvarOrcamentos
  removerGrupo?: Acao<string>
  removerSub?: Acao<{ grupo: string; sub: string }>
}

const entrada = 'w-32 shrink-0 rounded-xl border border-zinc-300 px-3 py-2 text-right text-base tabular-nums'

function BotaoRemover({ rotulo, acao, aposRemover }: { rotulo: string; acao: () => ReturnType<Acao<void>>; aposRemover: () => void }) {
  const { enviando, erro, enviar } = useEnvioSaude<void>(acao)
  return (
    <>
      <button type="button" disabled={enviando} onClick={async () => { if (await enviar()) aposRemover() }} className="min-h-9 text-sm text-zinc-600 underline underline-offset-4 disabled:opacity-60">
        Remover teto<span className="sr-only"> de {rotulo}</span>
      </button>
      {erro && <span role="alert" className="ml-2 text-sm text-red-800">{erro}</span>}
    </>
  )
}

// Todas as categorias com o teto sugerido pela média dos meses anteriores. A pessoa ajusta linha a linha e confirma tudo de uma vez.
export function FormOrcamentos({ linhas, acao = salvarOrcamentosAcao as AcaoSalvarOrcamentos, removerGrupo = removerOrcamentoAcao as Acao<string>, removerSub = removerOrcamentoSubAcao as Acao<{ grupo: string; sub: string }> }: Props) {
  const f = useFormOrcamentos(linhas, acao)
  const n = f.pendentes.length

  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.confirmarTodos() }} className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {linhas.map((l) => (
          <li key={l.grupo}>
            <details open={l.aberto} className="rounded-2xl bg-lev-card ring-1 ring-zinc-200">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0 truncate text-base font-medium text-zinc-900">{l.grupo}</span>
                <span className="shrink-0 whitespace-nowrap text-sm tabular-nums text-zinc-600">
                  {l.salvo !== null ? `Salvo ${formatarReais(l.salvo)}` : l.media !== null ? `Média ${formatarReais(l.media)}` : 'Sem média'}
                </span>
              </summary>
              <div className="border-t border-zinc-100 px-4 pb-4 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor={`teto-${chaveOrcamento(l.grupo)}`} className="text-base text-zinc-800">Teto mensal de {l.grupo}</label>
                  <input
                    id={`teto-${chaveOrcamento(l.grupo)}`}
                    inputMode="decimal"
                    value={f.valores[chaveOrcamento(l.grupo)] ?? ''}
                    onChange={(e) => f.digitar(l.grupo, null, e.target.value)}
                    placeholder="Sem teto"
                    className={entrada}
                  />
                </div>
                <p className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-sm text-zinc-600">
                  <span>
                    {l.media !== null ? `Média dos últimos ${l.mesesUsados} ${l.mesesUsados === 1 ? 'mês completo' : 'meses completos'}: ${formatarReais(l.media)}` : 'Ainda não há média dos meses anteriores.'}
                  </span>
                  {l.salvo !== null && <BotaoRemover rotulo={l.grupo} acao={() => removerGrupo(l.grupo)} aposRemover={() => f.limpar(l.grupo, null)} />}
                </p>

                {l.subs.length > 0 && (
                  <div className="mt-3 border-t border-zinc-100 pt-3">
                    <h3 className="text-sm font-medium text-zinc-700">Subcategorias</h3>
                    <ul className="mt-1 divide-y divide-zinc-100">
                      {l.subs.map((s) => {
                        const chave = chaveOrcamento(l.grupo, s.sub)
                        return (
                          <li key={s.sub} className="py-2">
                            <div className="flex items-center justify-between gap-3">
                              <label htmlFor={`teto-${chave}`} className="min-w-0 truncate text-base text-zinc-800">
                                {s.sub}<span className="sr-only"> em {l.grupo}</span>
                              </label>
                              <input id={`teto-${chave}`} inputMode="decimal" value={f.valores[chave] ?? ''} onChange={(e) => f.digitar(l.grupo, s.sub, e.target.value)} placeholder="Sem teto" className={entrada} />
                            </div>
                            <p className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 text-sm text-zinc-600">
                              <span>{s.media !== null ? `Média: ${formatarReais(s.media)}` : 'Sem média'}</span>
                              {s.salvo !== null && <BotaoRemover rotulo={`${s.sub} em ${l.grupo}`} acao={() => removerSub({ grupo: l.grupo, sub: s.sub })} aposRemover={() => f.limpar(l.grupo, s.sub)} />}
                            </p>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-0 -mx-1 bg-lev-fundo/95 px-1 pb-4 pt-2">
        <Mensagem erro={f.erro} salvou={f.salvou} />
        {f.aviso && <p role="status" className="mt-2 text-base text-zinc-700">{f.aviso}</p>}
        <button type="submit" disabled={f.enviando} className={`mt-2 w-full ${botao}`}>
          {f.enviando ? 'Salvando…' : n > 0 ? `Confirmar todos (${n})` : 'Confirmar todos'}
        </button>
        <p className="mt-2 text-sm text-zinc-600">Os valores vêm da média dos meses completos anteriores, sem as compras de tags &quot;fora da média&quot;. Nada é salvo até você confirmar.</p>
      </div>
    </form>
  )
}
