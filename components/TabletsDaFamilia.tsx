'use client'

import { ACOES_TABLETS, useTablets, type AcoesTablets } from '@/hooks/useTablets'
import { nomeDaPessoa, type MembroGestao } from '@/lib/familia/gestao'
import { MAX_NOME_DO_TABLET, MAX_TABLETS, VALIDADE_DO_CODIGO_DO_TABLET_MINUTOS } from '@/lib/familia/tablet'

type Props = { tablets: MembroGestao[]; acoes?: AcoesTablets }

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const botao = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-zinc-300 bg-lev-card text-zinc-900 disabled:opacity-60'
const botaoPerigo = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-lev-vermelho bg-lev-card text-lev-vermelho disabled:opacity-60'

// Tablets da família: o adulto gera um código (10 min, uso único), digita no tablet e dá um nome a ele. O tablet só mostra o Quadro.
// Aqui também se desliga um tablet com um toque.
export function TabletsDaFamilia({ tablets, acoes = ACOES_TABLETS }: Props) {
  const c = useTablets(acoes)
  const cheio = tablets.length >= MAX_TABLETS

  return (
    <section aria-label="Tablets" className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-medium text-zinc-600">Tablets</h2>

      {c.novo && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-lev-verde">
          <p className="text-base text-zinc-900">
            Código para {c.novo.nome}. No tablet, abra <span className="break-all font-medium">{`${window.location.origin}/tablet`}</span> e digite o código. Ele não aparece de novo.
          </p>
          <p className="rounded-xl bg-lev-fundo p-3 text-center text-3xl font-semibold tracking-widest text-zinc-900">{c.novo.codigo}</p>
          <p className="text-sm text-zinc-600">Vale por {VALIDADE_DO_CODIGO_DO_TABLET_MINUTOS} minutos e só pode ser usado uma vez.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void c.copiar()} className={botao}>
              {c.copiado ? 'Copiado' : 'Copiar as instruções'}
            </button>
            <button type="button" onClick={c.fechar} className={botao}>
              Pronto
            </button>
          </div>
        </div>
      )}

      {c.aberto ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void c.gerar()
          }}
          className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200"
        >
          <label htmlFor="nome-tablet" className="text-sm text-zinc-600">
            Nome do tablet (por exemplo, Tablet da sala)
          </label>
          <input id="nome-tablet" value={c.nome} onChange={(e) => c.setNome(e.target.value)} maxLength={MAX_NOME_DO_TABLET} className={campo} autoComplete="off" />
          {c.erro && (
            <p role="alert" className="text-sm text-lev-vermelho">
              {c.erro}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={c.ocupado} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-60">
              Gerar código
            </button>
            <button type="button" onClick={c.fechar} className={botao}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        !c.novo && (
          <button type="button" onClick={c.abrir} disabled={cheio} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-60">
            Parear um tablet
          </button>
        )
      )}

      {cheio && !c.aberto && <p className="px-1 text-sm text-zinc-600">A família já tem {MAX_TABLETS} tablets. Desligue um para parear outro.</p>}

      {!c.aberto && c.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {c.erro}
        </p>
      )}

      {tablets.length > 0 && (
        <ul aria-label="Tablets pareados" className="flex flex-col gap-2">
          {tablets.map((t) => (
            <li key={t.userId} className="flex items-center justify-between gap-3 rounded-2xl bg-lev-card p-3 ring-1 ring-zinc-200">
              <span className="flex flex-col">
                <span className="text-base text-lev-destaque">{nomeDaPessoa(t)}</span>
                <span className="text-sm text-zinc-600">Só mostra o Quadro da família</span>
              </span>
              <button
                type="button"
                disabled={c.ocupado}
                onClick={() => window.confirm(`Desligar ${nomeDaPessoa(t)}? O tablet sai do Levia na hora e, para voltar, precisa de um código novo.`) && void c.desligar(t.userId)}
                className={botaoPerigo}
              >
                Desligar
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
