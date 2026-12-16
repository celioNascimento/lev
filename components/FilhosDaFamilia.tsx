'use client'

import Link from 'next/link'
import { FichaDoFilho } from '@/components/FichaDoFilho'
import { FormDataDoFilho } from '@/components/FormDataDaFamilia'
import type { AcoesFicha } from '@/hooks/useFichaDoFilho'
import { ACOES_FILHOS, useFilhos, type AcoesFilhos } from '@/hooks/useFilhos'
import { descreverData, type DataDaFamilia } from '@/lib/familia/datas'
import type { MembroGestao } from '@/lib/familia/gestao'
import { nomeDaPessoa } from '@/lib/familia/gestao'

// `datas`: o aniversário de cada filho (userId -> data), com o ano porque quem vê esta tela é adulto. `hoje` (AAAA-MM-DD) só serve para a idade.
type Props = { filhos: MembroGestao[]; acoes?: AcoesFilhos; acoesFicha?: AcoesFicha; datas?: Record<string, DataDaFamilia>; hoje?: string }

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const botao = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-zinc-300 bg-lev-card text-zinc-900 disabled:opacity-60'

// Cadastrar um filho: o Levia cria o login e uma senha provisória. No primeiro acesso ele escolhe a própria senha e
// cadastra o código de segurança no celular dele (a tela do Levia guia cada passo).
export function FilhosDaFamilia({ filhos, acoes = ACOES_FILHOS, acoesFicha, datas = {}, hoje }: Props) {
  const c = useFilhos(acoes)

  return (
    <section aria-label="Cadastro de filhos" className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-medium text-zinc-600">Cadastrar um filho</h2>

      {c.acesso && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-lev-verde">
          <p className="text-base text-zinc-900">
            {c.acesso.redefinido ? `Acesso de ${c.acesso.nome} redefinido.` : c.acesso.liberado ? `Acesso de ${c.acesso.nome} liberado.` : `${c.acesso.nome} cadastrado.`} Passe estes dados agora: a senha não aparece de novo.
          </p>
          <p className="rounded-xl bg-lev-fundo p-3 text-sm text-zinc-900">
            <span className="block break-all">Login: {c.acesso.login}</span>
            <span className="block">Senha provisória: {c.acesso.senha}</span>
          </p>
          <p className="text-sm text-zinc-600">No primeiro acesso, {c.acesso.nome} escolhe a própria senha e cadastra o código de segurança no celular dele.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void c.copiar()} className={botao}>
              {c.copiado ? 'Copiado' : 'Copiar login e senha'}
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
            void c.cadastrar()
          }}
          className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200"
        >
          <label htmlFor="nome-filho" className="text-sm text-zinc-600">
            Nome do filho
          </label>
          <input id="nome-filho" value={c.nome} onChange={(e) => c.setNome(e.target.value)} maxLength={30} className={campo} autoComplete="off" />
          <label className="flex items-start gap-3 text-sm text-zinc-900">
            <input type="checkbox" checked={c.aceiteResponsavel} onChange={(e) => c.setAceiteResponsavel(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-zinc-300" />
            <span>
              Sou o responsável por este filho e aceito, por ele, os{' '}
              <Link href="/termos" target="_blank" className="text-lev-destaque underline">Termos de Uso</Link> e a{' '}
              <Link href="/privacidade" target="_blank" className="text-lev-destaque underline">Política de Privacidade</Link>.
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-zinc-900">
            <input type="checkbox" checked={c.semAcesso} onChange={(e) => c.setSemAcesso(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-zinc-300" />
            <span>Ele ainda não vai usar o app: criar só o perfil e a ficha, e dar o acesso depois.</span>
          </label>
          {c.erro && (
            <p role="alert" className="text-sm text-lev-vermelho">
              {c.erro}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={c.ocupado} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-60">
              Cadastrar
            </button>
            <button type="button" onClick={c.fechar} className={botao}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        !c.acesso && (
          <button type="button" onClick={c.abrir} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white">
            Cadastrar um filho
          </button>
        )
      )}

      {c.aviso && (
        <p role="status" className="rounded-2xl bg-lev-card p-4 text-base text-zinc-900 ring-1 ring-lev-verde">
          {c.aviso}
        </p>
      )}

      {!c.aberto && c.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {c.erro}
        </p>
      )}

      {filhos.length > 0 && (
        <ul aria-label="Filhos" className="flex flex-col gap-2">
          {filhos.map((f) => (
            <li key={f.userId} className="flex flex-col gap-2 rounded-2xl bg-lev-card p-3 ring-1 ring-zinc-200">
              <div className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-base text-lev-destaque">{nomeDaPessoa(f)}</span>
                  {f.dormente === true && <span className="text-sm text-zinc-600">Sem acesso ainda</span>}
                </span>
                {f.dormente === true ? (
                  <button
                    type="button"
                    disabled={c.ocupado}
                    onClick={() => window.confirm(`Dar acesso a ${nomeDaPessoa(f)}? Aparecem um login e uma senha provisória, uma única vez, para você passar a ele.`) && void c.darAcesso(f.userId)}
                    className={botao}
                  >
                    Dar acesso
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={c.ocupado}
                    onClick={() => window.confirm(`Redefinir o acesso de ${nomeDaPessoa(f)}? Ele ganha uma senha nova e precisa cadastrar o código de segurança de novo.`) && void c.redefinir(f.userId)}
                    className={botao}
                  >
                    Redefinir senha e 2º fator
                  </button>
                )}
              </div>
              <FichaDoFilho filhoId={f.userId} nome={nomeDaPessoa(f)} acoes={acoesFicha} />
              <details className="rounded-xl bg-lev-fundo px-3 py-2">
                <summary className="min-h-9 cursor-pointer text-sm text-zinc-900">
                  {datas[f.userId] ? `Aniversário: ${descreverData(datas[f.userId], hoje ?? null)}` : 'Informar o aniversário'}
                </summary>
                <div className="pt-3">
                  <FormDataDoFilho filhoId={f.userId} dataAtual={datas[f.userId] ?? null} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
