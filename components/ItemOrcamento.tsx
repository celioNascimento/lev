'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { apagarItemProjetoAcao, removerPrevistoAcao, salvarPrevistoAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { LinksItem } from '@/components/LinksItem'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'
import { useAlternar } from '@/hooks/useAlternar'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { LinhaOrcamento } from '@/lib/projetos/orcamento'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesItem = {
  salvarPrevisto: (d: { itemId: string; mes: string; valor: string }) => Promise<Resposta>
  removerPrevisto: (d: { itemId: string; mes: string }) => Promise<Resposta>
  apagarItem: (id: string) => Promise<Resposta>
}
const ACOES_REAIS: AcoesItem = { salvarPrevisto: salvarPrevistoAcao, removerPrevisto: removerPrevistoAcao, apagarItem: apagarItemProjetoAcao }

function LinhaMes({ itemId, mes, valor, remover }: { itemId: string; mes: string; valor: number; remover: AcoesItem['removerPrevisto'] }) {
  const a = useAcaoRapida()
  return (
    <li className="flex items-center justify-between gap-3 py-1">
      <span className="text-base text-zinc-800">{primeiraMaiuscula(rotuloMes(mes))}</span>
      <span className="flex items-center gap-1">
        <span className="whitespace-nowrap text-base tabular-nums text-zinc-900">{formatarReais(valor)}</span>
        <button type="button" disabled={a.enviando} onClick={() => void a.executar(() => remover({ itemId, mes }))} aria-label={`Tirar o previsto de ${rotuloMes(mes)}`} className="min-h-11 rounded-full px-3 text-base text-lev-vermelho disabled:opacity-60">Tirar</button>
      </span>
      {a.erro && <span role="alert" className="text-sm text-red-800">{a.erro}</span>}
    </li>
  )
}

// Um item do orçamento, num cartão só dele. Começa recolhido (nome, previsto e a soma das opções escolhidas);
// tocar no nome abre e recolhe. Aberto: o que se planeja gastar em cada mês, os links de referência (com a escolha
// das opções) e o formulário para acrescentar um mês. O conteúdo só fica escondido, então o que a pessoa digitou não se perde.
export function ItemOrcamento({ item, mesAtual, acoes = ACOES_REAIS, inicialAberto = false }: { item: LinhaOrcamento; mesAtual: string; acoes?: AcoesItem; inicialAberto?: boolean }) {
  const { aberto, alternar } = useAlternar(inicialAberto)
  const corpo = useId()
  const [mes, setMes] = useState(mesAtual)
  const [valor, setValor] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const previsto = useEnvioSaude(acoes.salvarPrevisto)
  const apagar = useEnvioSaude(acoes.apagarItem)
  return (
    <li className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h3 className="text-base font-medium text-zinc-900">
        <button type="button" onClick={alternar} aria-expanded={aberto} aria-controls={corpo} className="block w-full text-left">
          <span className="flex min-h-11 items-center justify-between gap-3">
            <span className="min-w-0">{item.nome}</span>
            <span className="flex shrink-0 items-center gap-1">
              <span className="sr-only">Previsto </span>
              <span className="whitespace-nowrap font-semibold tabular-nums">{formatarReais(item.total)}</span>
              <ChevronDown aria-hidden size={20} className={`text-zinc-500 transition-transform ${aberto ? 'rotate-180' : ''}`} />
            </span>
          </span>
          {item.opcoesEscolhidas > 0 && (
            <span className="block pb-1 text-sm font-normal tabular-nums text-lev-destaque">
              Escolhido: {formatarReais(item.escolhido)} · {item.opcoesEscolhidas === 1 ? '1 opção' : `${item.opcoesEscolhidas} opções`}
            </span>
          )}
        </button>
      </h3>

      <div id={corpo} hidden={!aberto} className="mt-2">
        {item.meses.length === 0 ? (
          <p className="text-sm text-zinc-600">Ainda sem valor previsto. Diga quanto e em que mês vai sair.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {item.meses.map((m) => <LinhaMes key={m.mes} itemId={item.id} mes={m.mes} valor={m.valor} remover={acoes.removerPrevisto} />)}
          </ul>
        )}

        <form
          onSubmit={(e) => { e.preventDefault(); void previsto.enviar({ itemId: item.id, mes, valor }).then((ok) => { if (ok) setValor('') }) }}
          className="mt-2 flex flex-col gap-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-base text-zinc-800">
              Mês
              <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className={campo} />
            </label>
            <label className="block text-base text-zinc-800">
              Valor (R$)
              <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" className={campo} />
            </label>
          </div>
          <Mensagem erro={previsto.erro} salvou={previsto.salvou} />
          <button type="submit" disabled={previsto.enviando} className={botao}>{previsto.enviando ? 'Salvando…' : 'Salvar previsto'}</button>
        </form>

        <LinksItem itemId={item.id} nomeItem={item.nome} links={item.links} />

        <div className="mt-1 flex flex-wrap items-center gap-1">
          <button type="button" onClick={alternar} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">Recolher item</button>
          {confirmando ? (
            <>
              <button type="button" disabled={apagar.enviando} onClick={() => void apagar.enviar(item.id)} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-vermelho disabled:opacity-60">Sim, apagar o item</button>
              <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmando(true)} aria-label={`Apagar o item ${item.nome}`} className="min-h-11 rounded-full px-3 text-base text-lev-vermelho">Apagar item</button>
          )}
        </div>
        {apagar.erro && <p role="alert" className="text-base text-red-800">{apagar.erro}</p>}
      </div>
    </li>
  )
}
