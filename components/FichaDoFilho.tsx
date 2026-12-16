'use client'

import { ACOES_FICHA, useFichaDoFilho, type AcoesFicha } from '@/hooks/useFichaDoFilho'
import type { CamposFicha } from '@/lib/familia/ficha-form'
import { LIMITES, TIPOS_SANGUINEOS } from '@/lib/familia/ficha-filho'
import { formatarDia } from '@/lib/financas/formatar'

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none disabled:bg-lev-fundo'
const rotulo = 'text-sm text-zinc-600'

type Props = { filhoId: string; nome: string; acoes?: AcoesFicha }

// A ficha da criança: os pais preenchem agora e o filho encontra tudo quando assumir o perfil. Saúde, memórias e local de nascimento ficam cifrados no servidor.
export function FichaDoFilho({ filhoId, nome, acoes = ACOES_FICHA }: Props) {
  const f = useFichaDoFilho(filhoId, acoes)
  const id = (n: string) => `ficha-${filhoId}-${n}`
  const bloqueado = !f.podeEditar

  function texto(chave: keyof Omit<CamposFicha, 'saudeLiberada' | 'compromissosLiberados'>, titulo: string, max: number) {
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={id(chave)} className={rotulo}>{titulo}</label>
        <input id={id(chave)} value={f.campos[chave]} maxLength={max} disabled={bloqueado} onChange={(e) => f.mudar(chave, e.target.value)} className={campo} autoComplete="off" />
      </div>
    )
  }

  return (
    <details className="rounded-xl bg-lev-fundo px-3 py-2" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && void f.carregar()}>
      <summary className="min-h-9 cursor-pointer text-sm text-zinc-900">Ficha de {nome}</summary>
      <div className="flex flex-col gap-4 pt-3">
        {f.estado === 'carregando' && <p role="status" className="text-sm text-zinc-600">Abrindo a ficha…</p>}
        {f.estado === 'erro' && (
          <>
            <p role="alert" className="text-sm text-lev-vermelho">{f.erro}</p>
            <button type="button" onClick={() => void f.carregar()} className="min-h-11 w-fit rounded-xl bg-lev-card px-4 text-base ring-1 ring-zinc-300">Tentar de novo</button>
          </>
        )}
        {f.estado === 'pronta' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void f.salvar()
            }}
            className="flex flex-col gap-5"
          >
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-zinc-900">Básicos</legend>
              {texto('apelido', 'Apelido', LIMITES.apelido)}
              <div className="flex flex-col gap-1">
                <label htmlFor={id('nascimento')} className={rotulo}>Nascimento</label>
                <input id={id('nascimento')} type="date" value={f.campos.nascimento} disabled={bloqueado} onChange={(e) => f.mudar('nascimento', e.target.value)} className={campo} />
              </div>
              {texto('localNascimento', 'Local de nascimento (protegido)', LIMITES.localNascimento)}
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-zinc-900">Escola</legend>
              {texto('escola', 'Escola', LIMITES.escola)}
              {texto('serie', 'Série', LIMITES.serie)}
              <div className="flex flex-col gap-1">
                <label htmlFor={id('turno')} className={rotulo}>Turno</label>
                <select id={id('turno')} value={f.campos.turno} disabled={bloqueado} onChange={(e) => f.mudar('turno', e.target.value)} className={campo}>
                  <option value="">—</option>
                  <option value="manha">Manhã</option>
                  <option value="tarde">Tarde</option>
                  <option value="integral">Integral</option>
                  <option value="noite">Noite</option>
                </select>
              </div>
              {texto('professor', 'Professor(a)', LIMITES.professor)}
              {texto('contatoEscola', 'Contato da escola', LIMITES.contatoEscola)}
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-zinc-900">Saúde (protegida)</legend>
              <div className="flex flex-col gap-1">
                <label htmlFor={id('tipoSanguineo')} className={rotulo}>Tipo sanguíneo</label>
                <select id={id('tipoSanguineo')} value={f.campos.tipoSanguineo} disabled={bloqueado} onChange={(e) => f.mudar('tipoSanguineo', e.target.value)} className={campo}>
                  <option value="">—</option>
                  {TIPOS_SANGUINEOS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={id('alergias')} className={rotulo}>Alergias</label>
                <textarea id={id('alergias')} value={f.campos.alergias} maxLength={LIMITES.alergias} rows={2} disabled={bloqueado} onChange={(e) => f.mudar('alergias', e.target.value)} className={`${campo} py-2`} />
              </div>
              {texto('plano', 'Plano de saúde', LIMITES.plano)}
              {texto('pediatra', 'Pediatra', LIMITES.pediatra)}
              {f.podeEditar && (
                <label className="flex items-start gap-3 text-sm text-zinc-900">
                  <input type="checkbox" checked={f.campos.saudeLiberada} onChange={(e) => f.mudar('saudeLiberada', e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-zinc-300" />
                  <span>{nome} pode ver esta parte quando assumir o perfil</span>
                </label>
              )}
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-zinc-900">Marcos e memórias (protegido)</legend>
              <div className="flex flex-col gap-1">
                <label htmlFor={id('memorias')} className={rotulo}>O que vale guardar</label>
                <textarea id={id('memorias')} value={f.campos.memorias} maxLength={LIMITES.memorias} rows={5} disabled={bloqueado} onChange={(e) => f.mudar('memorias', e.target.value)} className={`${campo} py-2`} />
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-zinc-900">Compromissos</legend>
              {f.compromissos.length === 0 ? (
                <p className="text-sm text-zinc-600">Nada marcado para {nome} nos próximos dias. Marque em &quot;Novo compromisso&quot;, na agenda do Quadro.</p>
              ) : (
                <ul aria-label={`Próximos compromissos de ${nome}`} className="flex flex-col gap-1 text-sm text-zinc-900">
                  {f.compromissos.map((c) => (
                    <li key={`${c.id}-${c.dia}`}>
                      <span className="font-medium">{c.titulo}</span>
                      <span className="text-zinc-600"> · {formatarDia(c.dia)}{c.horaInicio ? `, ${c.horaInicio}` : ''}{c.local ? ` · ${c.local}` : ''}</span>
                    </li>
                  ))}
                </ul>
              )}
              {f.podeEditar && (
                <label className="flex items-start gap-3 text-sm text-zinc-900">
                  <input type="checkbox" checked={f.campos.compromissosLiberados} onChange={(e) => f.mudar('compromissosLiberados', e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-zinc-300" />
                  <span>{nome} pode ver os compromissos dele e pedir alteração</span>
                </label>
              )}
            </fieldset>

            {f.erro && <p role="alert" className="text-sm text-lev-vermelho">{f.erro}</p>}
            {f.salvo && <p role="status" className="text-sm text-lev-verde">Ficha salva.</p>}
            {f.podeEditar ? (
              <button type="submit" disabled={f.ocupado} className="min-h-11 w-fit rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-60">Salvar ficha</button>
            ) : (
              <p className="text-sm text-zinc-600">Só os adultos da família editam a ficha.</p>
            )}
          </form>
        )}
      </div>
    </details>
  )
}
