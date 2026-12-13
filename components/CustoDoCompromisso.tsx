'use client'

import { useState } from 'react'
import { salvarCustoAcao } from '@/app/quadro/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import { formatarReais } from '@/lib/financas/formatar'
import { textoDoImpacto, type Custo, type ImpactoDoCusto } from '@/lib/quadro/custo'

type Props = {
  compromissoId: string
  // Mês (AAAA-MM) da ocorrência que o cartão mostra: o impacto é calculado para ele.
  mes: string
  custo?: Custo
  impacto?: ImpactoDoCusto
  categorias: string[]
  acao?: typeof salvarCustoAcao
}

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const rotulo = 'text-sm text-zinc-600'

const paraTexto = (n: number) => String(n).replace('.', ',')

// Custo previsto e impacto no orçamento do compromisso. Só adulto vê (a página nem lê o custo para filho e tablet).
export function CustoDoCompromisso({ compromissoId, mes, custo, impacto, categorias, acao = salvarCustoAcao }: Props) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [valor, setValor] = useState('')
  const [categoria, setCategoria] = useState('')

  function abrir() {
    setErro(null)
    setValor(custo ? paraTexto(custo.valor) : '')
    setCategoria(custo?.categoria ?? '')
    setAberto(true)
  }

  async function salvar(e: { valor: string; categoria: string }) {
    if (await rodar(() => acao({ compromissoId, ...e }))) setAberto(false)
  }

  if (aberto) {
    // Categoria que já não está na lista (apagada depois) continua escolhível para o custo não "sumir" da tela.
    const opcoes = custo && !categorias.includes(custo.categoria) ? [custo.categoria, ...categorias] : categorias
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void salvar({ valor, categoria })
        }}
        className="mt-3 flex flex-col gap-3 rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200"
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={rotulo} htmlFor={`cu-valor-${compromissoId}`}>Custo previsto (R$)</label>
            <input id={`cu-valor-${compromissoId}`} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" autoComplete="off" className={campo} />
          </div>
          <div>
            <label className={rotulo} htmlFor={`cu-cat-${compromissoId}`}>Categoria</label>
            <select id={`cu-cat-${compromissoId}`} value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
              <option value="">Escolha…</option>
              {opcoes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-sm text-zinc-600">Se o compromisso se repete, o valor vale para cada vez. Só adultos veem o custo.</p>
        {erro && (
          <p role="alert" className="text-sm text-lev-vermelho">
            {erro}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setErro(null); setAberto(false) }} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800">
            Cancelar
          </button>
          <button type="submit" disabled={ocupado} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-50">
            {ocupado ? 'Salvando…' : 'Salvar custo'}
          </button>
        </div>
        {custo && (
          <button type="button" disabled={ocupado} onClick={() => void salvar({ valor: '', categoria: '' })} className="min-h-11 text-sm font-medium text-lev-vermelho disabled:opacity-50">
            Tirar o custo
          </button>
        )}
      </form>
    )
  }

  return (
    <div className="mt-3 border-t border-zinc-200 pt-2">
      {custo ? (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 text-sm text-zinc-700">
            <p>
              <span className="font-medium">Custo previsto: {formatarReais(custo.valor)}</span> · {custo.categoria}
            </p>
            {impacto && textoDoImpacto(custo.categoria, mes, custo.valor, impacto).map((linha) => <p key={linha}>{linha}</p>)}
          </div>
          <button type="button" onClick={abrir} className="min-h-11 shrink-0 px-2 text-sm font-medium text-lev-destaque">
            Editar custo
          </button>
        </div>
      ) : (
        <button type="button" onClick={abrir} className="min-h-11 text-sm font-medium text-lev-destaque">
          Informar custo previsto
        </button>
      )}
    </div>
  )
}
