'use client'

import { salvarCasamentoAcao, salvarDataDoFilhoAcao } from '@/app/familia/acoes'
import { salvarMinhaDataAcao } from '@/app/contas/acoes'
import { useFormData, type AcaoDeData } from '@/hooks/useFormData'
import { MESES, type DataDaFamilia } from '@/lib/familia/datas'

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const botao = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-zinc-300 bg-lev-card text-zinc-900 disabled:opacity-60'

type BaseProps = {
  // Identifica os campos (rótulos e aria): único na tela.
  id: string
  dataAtual: DataDaFamilia | null
  acao: AcaoDeData
  ajuda?: string
}

// Dia, mês e ano (opcional) de uma data da família. O servidor confere tudo; aqui só se digita, salva e tira.
export function FormBase({ id, dataAtual, acao, ajuda }: BaseProps) {
  const f = useFormData(dataAtual, acao)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void f.salvar()
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-[4.5rem_1fr_6rem] gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-dia`} className="text-sm text-zinc-600">
            Dia
          </label>
          <input id={`${id}-dia`} value={f.dia} onChange={(e) => f.setDia(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="12" className={campo} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-mes`} className="text-sm text-zinc-600">
            Mês
          </label>
          <select id={`${id}-mes`} value={f.mes} onChange={(e) => f.setMes(e.target.value)} className={campo}>
            <option value="">Escolha</option>
            {MESES.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-ano`} className="text-sm text-zinc-600">
            Ano (opcional)
          </label>
          <input id={`${id}-ano`} value={f.ano} onChange={(e) => f.setAno(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="2018" className={campo} />
        </div>
      </div>
      {ajuda ? <p className="text-sm text-zinc-600">{ajuda}</p> : null}
      {f.erro ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {f.erro}
        </p>
      ) : null}
      {f.aviso ? (
        <p role="status" className="text-sm font-medium text-lev-destaque">
          {f.aviso}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!f.podeSalvar} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-60">
          {f.ocupado ? 'Salvando…' : 'Salvar'}
        </button>
        {dataAtual ? (
          <button type="button" disabled={f.ocupado} onClick={() => void f.tirar()} className={botao}>
            Tirar a data
          </button>
        ) : null}
      </div>
    </form>
  )
}

// O aniversário da própria pessoa (Configurações > Meu perfil).
export function FormMinhaData({ dataAtual }: { dataAtual: DataDaFamilia | null }) {
  return <FormBase id="minha-data" dataAtual={dataAtual} acao={(e) => salvarMinhaDataAcao(e)} ajuda="A família vê o dia e o mês. O ano é opcional e só os adultos o veem." />
}

// O aniversário de um filho, informado por um adulto autorizado a gerir a família.
export function FormDataDoFilho({ filhoId, dataAtual }: { filhoId: string; dataAtual: DataDaFamilia | null }) {
  return <FormBase id={`data-${filhoId}`} dataAtual={dataAtual} acao={(e) => salvarDataDoFilhoAcao({ filhoId, data: e })} ajuda="Só os adultos veem o ano; o filho e o tablet veem o dia e o mês." />
}

// O aniversário de casamento da casa (só adultos).
export function FormCasamento({ dataAtual }: { dataAtual: DataDaFamilia | null }) {
  return <FormBase id="casamento" dataAtual={dataAtual} acao={(e) => salvarCasamentoAcao({ data: e })} ajuda="Só os adultos da família veem esta data." />
}
