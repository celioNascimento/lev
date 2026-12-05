import { formatarReais } from '@/lib/financas/formatar'
import { primeiraMaiuscula } from '@/lib/financas/formatar'
import type { PreviaArquivo, TipoConta } from '@/lib/financas/importar/preparar'
import { rotuloMes } from '@/lib/financas/periodo'
import { campo } from '@/components/camposForm'

type Props = { arquivos: PreviaArquivo[]; contaTipo: TipoConta; meses: Record<string, string>; aoMudarMes: (nome: string, mes: string) => void }

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

// O que o Levia entendeu de cada arquivo, antes de gravar qualquer coisa.
export function PreviaImportacao({ arquivos, contaTipo, meses, aoMudarMes }: Props) {
  return (
    <ul className="flex flex-col gap-3">
      {arquivos.map((a) => (
        <li key={a.nome} className="rounded-xl border border-zinc-200 p-3">
          <p className="break-all text-base font-medium text-zinc-900">{a.nome}</p>
          {a.erro ? (
            <p role="alert" className="mt-1 text-base text-red-800">{a.erro}</p>
          ) : (
            <>
              <p className="mt-1 text-base text-zinc-700">
                {plural(a.novas.length, 'novo', 'novos')} · {plural(a.repetidas, 'já existe', 'já existem')}
                {a.ignoradas > 0 && ` · ${plural(a.ignoradas, 'ignorado', 'ignorados')}`}
              </p>
              {a.novas.length > 0 && (
                <ul className="mt-2 text-base text-zinc-700">
                  {a.porMes.map((m) => (
                    <li key={m.mes} className="flex justify-between gap-2">
                      <span>{primeiraMaiuscula(rotuloMes(m.mes))} · {plural(m.quantidade, 'lançamento', 'lançamentos')}</span>
                      <span className="tabular-nums">{formatarReais(m.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {a.rendas > 0 && <p className="mt-2 text-base text-zinc-700">{plural(a.rendas, 'entrada será marcada', 'entradas serão marcadas')} como renda (Pix seu, de R$ 1.000 ou mais).</p>}
              {a.novas.length > 0 && contaTipo === 'CREDIT' && (
                <label className="mt-2 block text-base text-zinc-800">
                  Mês da fatura (vencimento)
                  <input type="month" value={meses[a.nome] ?? ''} onChange={(e) => aoMudarMes(a.nome, e.target.value)} className={campo} />
                </label>
              )}
              {a.invalidas.length > 0 && (
                <details className="mt-2 text-base text-zinc-700">
                  <summary>{plural(a.invalidas.length, 'linha não entendida (fica de fora)', 'linhas não entendidas (ficam de fora)')}</summary>
                  <ul className="mt-1 list-disc pl-5 break-all">
                    {a.invalidas.slice(0, 5).map((l, i) => <li key={i}>{l}</li>)}
                  </ul>
                </details>
              )}
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
