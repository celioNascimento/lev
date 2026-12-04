'use client'

import { ACOES_CONVITES, useConvites, type AcoesConvites } from '@/hooks/useConvites'
import { rotuloDoPrazo, textoParaWhatsapp, type Convite } from '@/lib/familia/convite'

type Props = { convites: Convite[]; agora: string; acoes?: AcoesConvites }

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const botao = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-zinc-300 bg-lev-card text-zinc-900 disabled:opacity-60'

// Convidar um adulto: o link vale 48 horas e uma vez. Aparece aqui só quando criado (depois disso só dá para cancelar e criar outro).
export function ConvitesDaFamilia({ convites, agora, acoes = ACOES_CONVITES }: Props) {
  const c = useConvites(acoes)
  const hoje = new Date(agora)

  return (
    <section aria-label="Convites" className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-medium text-zinc-600">Convidar um adulto</h2>

      {c.novo && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-lev-verde">
          <p className="text-base text-zinc-900">Convite para {c.novo.nome} criado. Mande o link agora: ele não aparece de novo.</p>
          <p className="break-all rounded-xl bg-lev-fundo p-3 text-sm text-zinc-900">{c.novo.link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void c.copiar()} className={botao}>
              {c.copiado ? 'Link copiado' : 'Copiar o link'}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(textoParaWhatsapp(c.novo.nome, c.novo.link))}`} target="_blank" rel="noreferrer" className={`${botao} inline-flex items-center`}>
              Mandar pelo WhatsApp
            </a>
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
            void c.criar()
          }}
          className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200"
        >
          <label htmlFor="nome-convite" className="text-sm text-zinc-600">
            Nome de quem vai receber
          </label>
          <input id="nome-convite" value={c.nome} onChange={(e) => c.setNome(e.target.value)} maxLength={30} className={campo} autoComplete="off" />
          {c.erro && (
            <p role="alert" className="text-sm text-lev-vermelho">
              {c.erro}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={c.ocupado} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-60">
              Criar convite
            </button>
            <button type="button" onClick={c.fechar} className={botao}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        !c.novo && (
          <button type="button" onClick={c.abrir} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white">
            Convidar um adulto
          </button>
        )
      )}

      {!c.aberto && c.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {c.erro}
        </p>
      )}

      {convites.length > 0 && (
        <ul aria-label="Convites esperando" className="flex flex-col gap-2">
          {convites.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 rounded-2xl bg-lev-card p-3 ring-1 ring-zinc-200">
              <span className="flex flex-col">
                <span className="text-base text-lev-destaque">{v.nome}</span>
                <span className="text-sm text-zinc-600">{rotuloDoPrazo(v.expiraEm, hoje)}</span>
              </span>
              <button type="button" disabled={c.ocupado} onClick={() => window.confirm(`Cancelar o convite de ${v.nome}? O link deixa de funcionar.`) && void c.cancelar(v.id)} className={botao}>
                Cancelar
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
