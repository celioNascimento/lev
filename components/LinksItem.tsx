'use client'

import { adicionarLinksItemAcao, apagarLinkItemAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { useLinhasLink } from '@/hooks/useLinhasLink'
import { formatarReais } from '@/lib/financas/formatar'
import { enderecoSeguro, type LinhaLinkEntrada, type LinkItem } from '@/lib/projetos/links'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesLinks = {
  adicionar: (d: { itemId: string; links: LinhaLinkEntrada[] }) => Promise<Resposta>
  apagar: (id: string) => Promise<Resposta>
}
const ACOES_REAIS: AcoesLinks = { adicionar: adicionarLinksItemAcao, apagar: apagarLinkItemAcao }

function LinkSalvo({ link, apagar }: { link: LinkItem; apagar: AcoesLinks['apagar'] }) {
  const a = useAcaoRapida()
  return (
    <li className="py-2">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">
          {enderecoSeguro(link.url) ? (
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="break-words text-lev-azul underline decoration-lev-azul/30 underline-offset-4">{link.titulo}</a>
          ) : (
            link.titulo
          )}
          {link.preco !== null && <span className="block text-sm tabular-nums text-zinc-600">{formatarReais(link.preco)}</span>}
        </span>
        <button type="button" disabled={a.enviando} onClick={() => void a.executar(() => apagar(link.id))} aria-label={`Tirar o link ${link.titulo}`} className="min-h-11 shrink-0 rounded-full px-3 text-base text-lev-vermelho disabled:opacity-60">Tirar</button>
      </div>
      {a.erro && <p role="alert" className="text-sm text-red-800">{a.erro}</p>}
    </li>
  )
}

// Links de referência de um item (ex.: dois modelos de piso), com preço opcional. O preço é só referência:
// não entra no previsto. Começa com uma linha pronta; "+ Adicionar link" abre outra embaixo.
export function LinksItem({ itemId, nomeItem, links, acoes = ACOES_REAIS }: { itemId: string; nomeItem: string; links: LinkItem[]; acoes?: AcoesLinks }) {
  const linhas = useLinhasLink()
  const envio = useEnvioSaude(acoes.adicionar)
  return (
    <div className="mt-3 border-t border-zinc-100 pt-3">
      <h4 className="text-base font-medium text-zinc-900">Links de referência</h4>
      {links.length > 0 && <ul className="mt-1 divide-y divide-zinc-100">{links.map((l) => <LinkSalvo key={l.id} link={l} apagar={acoes.apagar} />)}</ul>}

      <form
        aria-label={`Novos links de ${nomeItem}`}
        onSubmit={(e) => { e.preventDefault(); void envio.enviar({ itemId, links: linhas.preenchidas }).then((ok) => { if (ok) linhas.limpar() }) }}
        className="mt-2 flex flex-col gap-3"
      >
        {linhas.linhas.map((l, i) => (
          <fieldset key={i} className="flex flex-col gap-2 rounded-xl bg-lev-fundo p-3">
            <legend className="sr-only">Link {i + 1}</legend>
            <label className="block text-sm text-zinc-700">
              Título
              <input aria-label={`Título do link ${i + 1}`} value={l.titulo} onChange={(e) => linhas.atualizar(i, 'titulo', e.target.value)} maxLength={80} placeholder="Ex.: Piso porcelanato cinza" className={campo} />
            </label>
            <label className="block text-sm text-zinc-700">
              Endereço (link)
              <input aria-label={`Endereço do link ${i + 1}`} inputMode="url" autoCapitalize="none" value={l.url} onChange={(e) => linhas.atualizar(i, 'url', e.target.value)} placeholder="Cole o link aqui" className={campo} />
            </label>
            <label className="block text-sm text-zinc-700">
              Preço (opcional, R$)
              <input aria-label={`Preço do link ${i + 1}`} inputMode="decimal" value={l.preco} onChange={(e) => linhas.atualizar(i, 'preco', e.target.value)} placeholder="0,00" className={campo} />
            </label>
            {linhas.linhas.length > 1 && (
              <button type="button" onClick={() => linhas.tirar(i)} aria-label={`Tirar a linha do link ${i + 1}`} className="min-h-11 self-start rounded-full px-3 text-base text-lev-vermelho">Tirar esta linha</button>
            )}
          </fieldset>
        ))}
        <Mensagem erro={envio.erro} salvou={envio.salvou} />
        <div className="flex flex-wrap items-center gap-2">
          {linhas.podeAdicionar && (
            <button type="button" onClick={linhas.adicionar} className="min-h-11 rounded-full border border-lev-azul px-4 text-base font-semibold text-lev-azul">+ Adicionar link</button>
          )}
          <button type="submit" disabled={envio.enviando} className={botao}>{envio.enviando ? 'Salvando…' : 'Salvar links'}</button>
        </div>
      </form>
    </div>
  )
}
