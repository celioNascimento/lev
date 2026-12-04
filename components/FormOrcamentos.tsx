'use client'

import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { excluirOrcamentoLinhaAcao, incluirOrcamentoLinhaAcao, removerOrcamentoAcao, removerOrcamentoSubAcao, salvarOrcamentosAcao } from '@/app/contas/acoes'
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
  excluirLinha?: Acao<{ grupo: string; sub?: string }>
  incluirLinha?: Acao<{ grupo: string; sub?: string; teto: string }>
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

// Excluir a linha da lista (categoria ou subcategoria): pede confirmação, porque a tela não tem como trazê-la de volta.
function BotaoExcluir({ rotulo, aviso, acao, aposExcluir }: { rotulo: string; aviso: string; acao: () => ReturnType<Acao<void>>; aposExcluir: () => void }) {
  const { enviando, erro, enviar } = useEnvioSaude<void>(acao)
  const [confirmando, setConfirmando] = useState(false)
  if (!confirmando) {
    return (
      <button type="button" onClick={() => setConfirmando(true)} className="min-h-9 text-sm text-lev-vermelho underline underline-offset-4">
        Excluir linha<span className="sr-only"> de {rotulo}</span>
      </button>
    )
  }
  return (
    <span role="group" aria-label={`Confirmar a exclusão de ${rotulo}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-700">
      <span>{aviso}</span>
      <button type="button" disabled={enviando} onClick={async () => { if (await enviar()) aposExcluir() }} className="min-h-9 font-semibold text-lev-vermelho disabled:opacity-60">
        {enviando ? 'Excluindo…' : 'Sim, excluir'}
      </button>
      <button type="button" disabled={enviando} onClick={() => setConfirmando(false)} className="min-h-9">Não</button>
      {erro && <span role="alert" className="text-red-800">{erro}</span>}
    </span>
  )
}

// Incluir uma categoria (grupo livre) ou uma subcategoria (grupo fixo): pede nome e teto e grava na hora. Está dentro do formulário da tela,
// então não usa <form> (o Enter aqui inclui a linha, não confirma todos os tetos).
function IncluirLinha({ botao, rotuloNome, grupoFixo, acao, aoIncluir }: { botao: string; rotuloNome: string; grupoFixo?: string; acao: Acao<{ grupo: string; sub?: string; teto: string }>; aoIncluir: (grupo: string, sub: string | null) => void }) {
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [teto, setTeto] = useState('')
  const { enviando, erro, enviar } = useEnvioSaude<{ nome: string; teto: string }>((d) => acao(grupoFixo ? { grupo: grupoFixo, sub: d.nome.trim(), teto: d.teto.trim() } : { grupo: d.nome.trim(), teto: d.teto.trim() }))
  const id = useId()

  async function incluir() {
    if (!(await enviar({ nome, teto }))) return
    aoIncluir(grupoFixo ?? nome.replace(/\s+/g, ' ').trim(), grupoFixo ? nome.replace(/\s+/g, ' ').trim() : null)
    setNome('')
    setTeto('')
    setAberto(false)
  }
  const aoTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    void incluir()
  }

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">
        {botao}
      </button>
    )
  }
  return (
    <div role="group" aria-label={botao} className="flex flex-col gap-2 rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200">
      <label htmlFor={`${id}-nome`} className="text-base text-zinc-800">{rotuloNome}</label>
      <input id={`${id}-nome`} value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={aoTeclar} maxLength={40} className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-base" />
      <label htmlFor={`${id}-teto`} className="text-base text-zinc-800">Teto mensal (R$)</label>
      <input id={`${id}-teto`} inputMode="decimal" value={teto} onChange={(e) => setTeto(e.target.value)} onKeyDown={aoTeclar} placeholder="0,00" className={`${entrada} w-full`} />
      {erro && <p role="alert" className="text-sm text-red-800">{erro}</p>}
      <div className="flex items-center gap-1">
        <button type="button" disabled={enviando} onClick={() => void incluir()} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque disabled:opacity-60">
          {enviando ? 'Incluindo…' : 'Incluir'}
        </button>
        <button type="button" disabled={enviando} onClick={() => setAberto(false)} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Cancelar</button>
      </div>
    </div>
  )
}

// Todas as categorias com o teto sugerido pela média dos meses anteriores. A pessoa ajusta linha a linha e confirma tudo de uma vez.
export function FormOrcamentos({ linhas, acao = salvarOrcamentosAcao as AcaoSalvarOrcamentos, removerGrupo = removerOrcamentoAcao as Acao<string>, removerSub = removerOrcamentoSubAcao as Acao<{ grupo: string; sub: string }>, excluirLinha = excluirOrcamentoLinhaAcao as Acao<{ grupo: string; sub?: string }>, incluirLinha = incluirOrcamentoLinhaAcao as Acao<{ grupo: string; sub?: string; teto: string }> }: Props) {
  // Linhas excluídas somem na hora; a lista que vem do servidor já chega sem elas depois de salvar.
  const [foraAgora, setForaAgora] = useState<Set<string>>(() => new Set())
  const marcarFora = (grupo: string, sub: string | null) => setForaAgora((a) => new Set(a).add(chaveOrcamento(grupo, sub)))
  const visiveis = useMemo(
    () => linhas.filter((l) => !foraAgora.has(chaveOrcamento(l.grupo))).map((l) => ({ ...l, subs: l.subs.filter((s) => !foraAgora.has(chaveOrcamento(l.grupo, s.sub))) })),
    [linhas, foraAgora],
  )
  const f = useFormOrcamentos(visiveis, acao)
  const n = f.pendentes.length
  // Aberto ou recolhido de cada categoria (começa como a tela sugere: aberta se tem média). O que foi digitado não se perde ao recolher.
  const [abertas, setAbertas] = useState<Record<string, boolean>>(() => Object.fromEntries(linhas.map((l) => [l.grupo, l.aberto])))
  const estaAberta = (l: LinhaGrupoOrcamento) => abertas[l.grupo] ?? l.aberto
  // Linha incluída: deixa de contar como excluída nesta sessão e a categoria dela fica aberta para mostrar a linha nova.
  const aoIncluir = (grupo: string, sub: string | null) => {
    setForaAgora((a) => {
      const novo = new Set(a)
      novo.delete(chaveOrcamento(grupo, sub))
      if (sub !== null) novo.delete(chaveOrcamento(grupo))
      return novo
    })
    setAbertas((a) => ({ ...a, [grupo]: true }))
  }
  const algumaAberta = visiveis.some(estaAberta)
  const alternarTodas = () => setAbertas(Object.fromEntries(visiveis.map((l) => [l.grupo, !algumaAberta])))

  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.confirmarTodos() }} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <IncluirLinha botao="Incluir categoria" rotuloNome="Nome da categoria" acao={incluirLinha} aoIncluir={aoIncluir} />
        {visiveis.length > 0 && (
          <button type="button" onClick={alternarTodas} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">
            {algumaAberta ? 'Recolher todas' : 'Abrir todas'}
          </button>
        )}
      </div>
      {visiveis.length === 0 && <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-700 ring-1 ring-zinc-200">Nenhuma linha na lista. As que você excluiu não aparecem mais aqui.</p>}
      <ul className="flex flex-col gap-3">
        {visiveis.map((l) => (
          <li key={l.grupo}>
            <details open={estaAberta(l)} onToggle={(e) => { const aberto = e.currentTarget.open; setAbertas((a) => (a[l.grupo] === aberto ? a : { ...a, [l.grupo]: aberto })) }} className="rounded-2xl bg-lev-card ring-1 ring-zinc-200">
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
                <p className="mt-1 flex justify-end text-sm">
                  <BotaoExcluir rotulo={l.grupo} aviso={`Excluir ${l.grupo}${l.subs.length > 0 ? ' e as subcategorias' : ''} da lista?`} acao={() => excluirLinha({ grupo: l.grupo })} aposExcluir={() => marcarFora(l.grupo, null)} />
                </p>

                <div className="mt-2 border-t border-zinc-100 pt-1">
                  <IncluirLinha botao="Incluir subcategoria" rotuloNome={`Nome da subcategoria em ${l.grupo}`} grupoFixo={l.grupo} acao={incluirLinha} aoIncluir={aoIncluir} />
                </div>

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
                            <p className="flex justify-end text-sm">
                              <BotaoExcluir rotulo={`${s.sub} em ${l.grupo}`} aviso={`Excluir ${s.sub} da lista?`} acao={() => excluirLinha({ grupo: l.grupo, sub: s.sub })} aposExcluir={() => marcarFora(l.grupo, s.sub)} />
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
