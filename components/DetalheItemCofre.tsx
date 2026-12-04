'use client'

import { Copy, Eye, EyeOff, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { ajudaTexto, botaoPerigo, botaoSecundario, erroTexto } from './cofre-estilos'
import { enderecoDoSite, type ItemAberto } from '@/lib/cofre/tipos'
import type { Cofre } from '@/hooks/useCofre'

type Props = {
  item: ItemAberto
  cofre: Pick<Cofre, 'mandarParaLixeira' | 'ocupado'>
  copiar: (texto: string, rotulo: string) => Promise<void>
  copiado: string | null
  erroCopia: string | null
  editar: () => void
  fechar: () => void
  // Onde o item vive ("Meu" ou "Família"), quando a tela sabe.
  espaco?: string
}

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-zinc-200 py-3 last:border-b-0">
      <span className="text-sm text-zinc-600">{rotulo}</span>
      {children}
    </div>
  )
}

// Um item aberto: a senha vem escondida (olho para mostrar) e dá para copiar. Copiar limpa a área de transferência em 30 s.
export function DetalheItemCofre({ item, cofre, copiar, copiado, erroCopia, editar, fechar, espaco }: Props) {
  const c = item.conteudo
  const [mostrar, setMostrar] = useState(false)
  const [historico, setHistorico] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const site = enderecoDoSite(c.site)
  const aviso = (rotulo: string) => (copiado === rotulo ? <span className="text-sm font-medium text-lev-destaque">Copiado (limpa em 30 s)</span> : null)

  return (
    <div className="mt-3">
      {espaco ? <p className={ajudaTexto}>Espaço: {espaco}</p> : null}
      {c.categoria ? <p className={ajudaTexto}>{c.categoria}</p> : null}
      {c.tipo === 'senha' ? (
        <>
          {c.site ? (
            <Linha rotulo="Site">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-all text-base text-zinc-900">{c.site}</span>
                {site ? (
                  <a href={site} target="_blank" rel="noopener noreferrer" aria-label="Abrir o site" className="flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                    <ExternalLink aria-hidden size={20} />
                  </a>
                ) : null}
              </div>
            </Linha>
          ) : null}
          {c.usuario ? (
            <Linha rotulo="Usuário">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-all text-base text-zinc-900">{c.usuario}</span>
                <button type="button" onClick={() => void copiar(c.usuario, 'usuario')} aria-label="Copiar usuário" className="flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                  <Copy aria-hidden size={20} />
                </button>
              </div>
              {aviso('usuario')}
            </Linha>
          ) : null}
          <Linha rotulo="Senha">
            <div className="flex items-center justify-between gap-1">
              <span className="min-w-0 break-all font-mono text-base text-zinc-900">{mostrar ? c.senha : '••••••••••••'}</span>
              <span className="flex shrink-0">
                <button type="button" onClick={() => setMostrar((m) => !m)} aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={mostrar} className="flex size-11 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                  {mostrar ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
                </button>
                <button type="button" onClick={() => void copiar(c.senha, 'senha')} aria-label="Copiar senha" className="flex size-11 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                  <Copy aria-hidden size={20} />
                </button>
              </span>
            </div>
            {aviso('senha')}
          </Linha>
        </>
      ) : null}
      {c.nota ? (
        <Linha rotulo="Nota">
          <p className="whitespace-pre-wrap break-words text-base text-zinc-900">{c.nota}</p>
          <button type="button" onClick={() => void copiar(c.nota, 'nota')} className="min-h-11 self-start text-base font-medium text-lev-destaque">
            Copiar nota
          </button>
          {aviso('nota')}
        </Linha>
      ) : null}
      {erroCopia ? <p className={erroTexto}>{erroCopia}</p> : null}
      {c.historico.length > 0 ? (
        <Linha rotulo={`Senhas anteriores (${c.historico.length})`}>
          <button type="button" onClick={() => setHistorico((h) => !h)} aria-expanded={historico} className="min-h-11 self-start text-base font-medium text-lev-destaque">
            {historico ? 'Esconder' : 'Mostrar'}
          </button>
          {historico && (
            <ul className="flex flex-col gap-2">
              {c.historico.map((h, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block break-all font-mono text-base text-zinc-900">{h.senha}</span>
                    <span className={ajudaTexto}>até {dia(h.em)}</span>
                  </span>
                  <button type="button" onClick={() => void copiar(h.senha, `antiga-${i}`)} aria-label="Copiar senha anterior" className="flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                    <Copy aria-hidden size={20} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Linha>
      ) : null}
      <p className={`${ajudaTexto} mt-2`}>Atualizado em {dia(c.atualizadoEm)}</p>
      {erro ? (
        <p role="alert" className={`${erroTexto} mt-2`}>
          {erro}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={editar} className={botaoSecundario}>
          Editar
        </button>
        {confirmando ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-zinc-100 p-3">
            <p className="text-base text-zinc-900">Mandar para a lixeira? Dá para restaurar depois.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmando(false)} className={`${botaoSecundario} flex-1`}>
                Não
              </button>
              <button
                type="button"
                disabled={cofre.ocupado}
                onClick={async () => {
                  const r = await cofre.mandarParaLixeira(item.id)
                  if (r.ok) fechar()
                  else setErro(r.erro)
                }}
                className={`${botaoPerigo} flex-1`}
              >
                Sim, mandar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} className={botaoPerigo}>
            Mandar para a lixeira
          </button>
        )}
      </div>
    </div>
  )
}
