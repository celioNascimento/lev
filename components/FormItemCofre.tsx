'use client'

import { useState } from 'react'
import { CampoSenha } from './CampoSenha'
import { GeradorSenha } from './GeradorSenha'
import { MedidorForca } from './MedidorForca'
import { ajudaTexto, botaoPrimario, botaoSecundario, campo, erroTexto, rotulo } from './cofre-estilos'
import { CATEGORIAS, LIMITES, type ItemAberto, type TipoItem } from '@/lib/cofre/tipos'
import type { Cofre } from '@/hooks/useCofre'

type Props = { cofre: Pick<Cofre, 'salvarItem' | 'ocupado'>; existente?: ItemAberto; fechar: () => void }

// Criar ou editar um item (senha ou nota segura). O conteúdo é cifrado no aparelho antes de ir ao servidor.
export function FormItemCofre({ cofre, existente, fechar }: Props) {
  const c = existente?.conteudo
  const [tipo, setTipo] = useState<TipoItem>(c?.tipo ?? 'senha')
  const [titulo, setTitulo] = useState(c?.titulo ?? '')
  const [site, setSite] = useState(c?.site ?? '')
  const [usuario, setUsuario] = useState(c?.usuario ?? '')
  const [senha, setSenha] = useState(c?.senha ?? '')
  const [nota, setNota] = useState(c?.nota ?? '')
  const [categoria, setCategoria] = useState(c?.categoria ?? '')
  const [favorito, setFavorito] = useState(c?.favorito ?? false)
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  return (
    <form
      className="mt-4 flex flex-col gap-4"
      onSubmit={async (ev) => {
        ev.preventDefault()
        setErro(null)
        const r = await cofre.salvarItem({ tipo, titulo, site, usuario, senha, nota, categoria, favorito }, existente)
        if (r.ok) fechar()
        else setErro(r.erro)
      }}
    >
      {!existente && (
        <div role="group" aria-label="Tipo do item" className="grid grid-cols-2 gap-2">
          {(['senha', 'nota'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} className={`min-h-11 rounded-full border px-4 text-base font-medium ${tipo === t ? 'border-lev-azul bg-lev-azul text-white' : 'border-zinc-300 bg-lev-card text-zinc-900'}`}>
              {t === 'senha' ? 'Senha' : 'Nota segura'}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <label htmlFor="item-titulo" className={rotulo}>
          Nome
        </label>
        <input id="item-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={LIMITES.titulo + 10} placeholder={tipo === 'senha' ? 'Ex.: Netflix' : 'Ex.: Wi-Fi da casa'} autoComplete="off" className={campo} />
      </div>
      {tipo === 'senha' && (
        <>
          <div className="flex flex-col gap-2">
            <label htmlFor="item-site" className={rotulo}>
              Site (opcional)
            </label>
            <input id="item-site" value={site} onChange={(e) => setSite(e.target.value)} inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="netflix.com" className={campo} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="item-usuario" className={rotulo}>
              Usuário ou e-mail (opcional)
            </label>
            <input id="item-usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} className={campo} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="item-senha" className={rotulo}>
              Senha
            </label>
            <CampoSenha id="item-senha" value={senha} onChange={setSenha} autoComplete="new-password" className={`${campo} font-mono`} />
            <MedidorForca senha={senha} />
            <button type="button" onClick={() => setGerando((g) => !g)} aria-expanded={gerando} className={botaoSecundario}>
              {gerando ? 'Fechar o gerador' : 'Gerar uma senha forte'}
            </button>
            {gerando && (
              <GeradorSenha
                aoUsar={(s) => {
                  setSenha(s)
                  setGerando(false)
                }}
              />
            )}
          </div>
        </>
      )}
      <div className="flex flex-col gap-2">
        <label htmlFor="item-nota" className={rotulo}>
          {tipo === 'nota' ? 'Nota' : 'Nota (opcional)'}
        </label>
        <textarea id="item-nota" value={nota} onChange={(e) => setNota(e.target.value)} rows={tipo === 'nota' ? 6 : 3} maxLength={LIMITES.nota + 100} placeholder={tipo === 'nota' ? 'PIN, perguntas de segurança, código do Wi-Fi…' : ''} className={campo} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="item-categoria" className={rotulo}>
          Categoria (opcional)
        </label>
        <select id="item-categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
          <option value="">Sem categoria</option>
          {CATEGORIAS.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={favorito} onChange={(e) => setFavorito(e.target.checked)} className="size-5" />
        Favorito (aparece primeiro)
      </label>
      {existente && existente.conteudo.historico.length > 0 && <p className={ajudaTexto}>Se você trocar a senha, a anterior fica guardada no histórico do item.</p>}
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="button" onClick={fechar} className={`${botaoSecundario} flex-1`}>
          Cancelar
        </button>
        <button type="submit" disabled={cofre.ocupado} className={`${botaoPrimario} flex-1`}>
          {cofre.ocupado ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}
