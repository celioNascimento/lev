'use client'

import { EyeOff } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { abrirOcultacaoAcao, mostrarLancamentoAcao, ocultarLancamentoAcao } from '@/app/contas/acoes'
import { Folha } from '@/components/Folha'
import { useOcultarLancamento, type AcoesOcultar } from '@/hooks/useOcultarLancamento'
import { avisoDeParcelas, diaDaSemana, nomeDoMembro, resumoOcultacao } from '@/lib/financas/ocultar'

const ACOES_REAIS: AcoesOcultar = { abrir: abrirOcultacaoAcao, ocultar: ocultarLancamentoAcao, mostrar: mostrarLancamentoAcao }

type Props = {
  transacao: { id: string; descricao: string }
  // Texto do botão que abre a folha. Sem `rotulo` e sem `aberta`, nada aparece.
  rotulo?: string
  // Uso controlado (aberta por quem chama, ex.: pelo editor de categoria).
  aberta?: boolean
  aoFechar?: () => void
  // Só para testes: troca as chamadas ao servidor.
  acoes?: AcoesOcultar
}

const chip = 'cursor-pointer rounded-full px-3.5 py-2 text-base ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lev-azul'
const chipOn = 'bg-lev-azul text-white ring-lev-azul'
const chipOff = 'bg-lev-card text-zinc-800 ring-zinc-300'

// A folha "Ocultar por um tempo" (presente oculto): esconde UM lançamento da Família de quem a pessoa escolher, até uma data.
// Já oculto por quem abriu: mostra o resumo, com Alterar e Mostrar agora.
export function OcultarLancamento({ transacao, rotulo, aberta, aoFechar, acoes }: Props) {
  const o = useOcultarLancamento(transacao.id, acoes ?? ACOES_REAIS, aoFechar)
  const abriu = useRef(false)
  useEffect(() => {
    if (aberta && !abriu.current) { abriu.current = true; void o.abrir() }
    if (!aberta) abriu.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta])

  const fechar = () => { o.fechar(); aoFechar?.() }
  const aviso = avisoDeParcelas(o.dados?.parcelas ?? null)
  const semana = diaDaSemana(o.ate)

  return (
    <>
      {rotulo && (
        <button type="button" onClick={() => void o.abrir()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm text-zinc-600 underline decoration-zinc-300 underline-offset-4">
          <EyeOff aria-hidden size={13} />
          {rotulo}
        </button>
      )}
      {o.aberto && (
        <Folha titulo="Ocultar por um tempo" fechar={fechar}>
          <p className="mt-1 truncate text-base text-zinc-600">{transacao.descricao}</p>
          {o.carregando && <p className="mt-4 text-base text-zinc-600">Abrindo…</p>}
          {o.erro && !o.dados && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{o.erro}</p>}

          {o.dados && o.semOutrasPessoas && <p className="mt-4 text-base text-zinc-700">Ainda não há outras pessoas na casa para esconder este lançamento.</p>}

          {o.dados && !o.semOutrasPessoas && o.noResumo && o.dados.atual && (
            <>
              <p className="mt-4 text-base font-medium text-zinc-900">{resumoOcultacao(o.dados.atual, o.dados.membros)}</p>
              <p className="mt-1 text-base text-zinc-600">Só você vê este selo. Volta a aparecer sozinho às 00:00 do dia escolhido.</p>
              {aviso && <p className="mt-2 text-base text-zinc-700">{aviso}</p>}
              {o.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{o.erro}</p>}
              <div className="mt-5 flex flex-col gap-2">
                <button type="button" onClick={o.alterar} disabled={o.salvando} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">Alterar</button>
                <button type="button" onClick={() => void o.mostrarAgora()} disabled={o.salvando} className="rounded-full bg-lev-card px-5 py-3 text-base font-semibold text-lev-destaque ring-1 ring-lev-azul disabled:opacity-60">
                  {o.salvando ? 'Salvando…' : 'Mostrar agora'}
                </button>
              </div>
            </>
          )}

          {o.dados && !o.semOutrasPessoas && !o.noResumo && (
            <>
              <p className="mt-2 text-base text-zinc-700">Quem você escolher não vê o nome nem a categoria: só o valor e a data, como se o banco ainda estivesse processando.</p>
              <fieldset className="mt-4">
                <legend className="text-base text-zinc-800">Esconder de</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  <label className={`${chip} ${o.casaToda ? chipOn : chipOff}`}>
                    <input type="checkbox" checked={o.casaToda} onChange={o.alternarCasaToda} className="sr-only" />
                    Casa toda
                  </label>
                  {o.dados.membros.map((m) => (
                    <label key={m.id} className={`${chip} ${o.usuarios.includes(m.id) ? chipOn : chipOff}`}>
                      <input type="checkbox" checked={o.usuarios.includes(m.id)} onChange={() => o.alternarMembro(m.id)} className="sr-only" />
                      {nomeDoMembro(m)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="mt-4 block text-base text-zinc-800">
                Volta a aparecer em
                <input type="date" value={o.ate} min={o.limites?.min} max={o.limites?.max} onChange={(ev) => o.mudarData(ev.target.value)} className="mt-1 block w-full rounded-xl border border-zinc-300 bg-lev-card px-3 py-2.5 text-base" />
              </label>
              <p aria-live="polite" className="mt-1 text-base text-zinc-600">{semana ? `${semana}, às 00:00` : 'Escolha a data (obrigatória).'}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {o.atalhos.map((a) => (
                  <button key={a.rotulo} type="button" onClick={() => o.mudarData(a.dia)} className={`min-h-9 ${chip} ${o.ate === a.dia ? chipOn : chipOff}`}>{a.rotulo}</button>
                ))}
              </div>
              {aviso && <p className="mt-4 rounded-xl bg-zinc-50 px-3 py-2 text-base text-zinc-800 ring-1 ring-zinc-200">{aviso}</p>}
              {o.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{o.erro}</p>}
              <div className="mt-5 flex flex-col gap-2">
                <button type="button" onClick={() => void o.salvar()} disabled={o.salvando} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
                  {o.salvando ? 'Salvando…' : o.dados.atual ? 'Salvar alteração' : 'Ocultar'}
                </button>
                {o.dados.atual ? (
                  <button type="button" onClick={o.voltar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Voltar</button>
                ) : (
                  <button type="button" onClick={fechar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
                )}
              </div>
            </>
          )}
        </Folha>
      )}
    </>
  )
}
