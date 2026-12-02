// Esqueletos: blocos cinza pulsando, no formato de cada tela, enquanto os dados chegam. Só desenham; não leem nada.
// A animação some para quem pediu menos movimento no aparelho. O leitor de tela ouve só "Carregando…".

export function Pulso({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`motion-safe:animate-pulse rounded-lg bg-zinc-200 ${className}`} />
}

function Moldura({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Carregando…</span>
      {children}
    </div>
  )
}

// A barra limpa do topo dos módulos: ☰ à esquerda, título no meio, ⋮ à direita.
function BarraEsqueleto() {
  return (
    <div className="border-b border-zinc-200 bg-lev-card px-5">
      <div className="mx-auto grid min-h-14 w-full max-w-2xl grid-cols-[1fr_auto_1fr] items-center gap-1">
        <Pulso className="size-8 rounded-full" />
        <Pulso className="h-6 w-32" />
        <Pulso className="size-8 justify-self-end rounded-full" />
      </div>
    </div>
  )
}

const card = 'rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200'

function LinhaEsqueleto() {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Pulso className="size-10 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Pulso className="h-4 w-2/3" />
        <Pulso className="h-3 w-1/3" />
      </div>
      <Pulso className="h-4 w-16" />
    </div>
  )
}

// Lista de cartões: barra, um cartão de resumo e linhas. Serve para a maioria das telas (extrato, tags, projetos, configurações...).
function EsqueletoLista() {
  return (
    <>
      <BarraEsqueleto />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 pt-4">
        <div className={card}>
          <Pulso className="h-4 w-24" />
          <Pulso className="mt-3 h-9 w-48" />
        </div>
        <div className={`${card} flex flex-col divide-y divide-zinc-100`}>
          {Array.from({ length: 5 }, (_, i) => (
            <LinhaEsqueleto key={i} />
          ))}
        </div>
      </div>
    </>
  )
}

// Telas com números e gráfico no topo (aba Mês, Cartão, Investimentos, Saúde): barra, cartão com gráfico e três números, blocos e uma lista.
function EsqueletoMes() {
  return (
    <>
      <BarraEsqueleto />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 pt-4">
        <div className={card}>
          <Pulso className="h-32 w-full" />
          <div className="mt-3 grid grid-cols-3 gap-3 border-t border-zinc-200 pt-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <Pulso className="h-3 w-12" />
                <Pulso className="h-6 w-20" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Pulso key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <div className={`${card} flex flex-col divide-y divide-zinc-100`}>
          {Array.from({ length: 3 }, (_, i) => (
            <LinhaEsqueleto key={i} />
          ))}
        </div>
      </div>
    </>
  )
}

// Investimentos (visão geral e uma instituição): barra, cartão com os três números e a nota, e um cartão com título,
// a rosca (anel) e as linhas da lista (instituições ou tipos).
function EsqueletoInvestimentos() {
  return (
    <>
      <BarraEsqueleto />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-4">
        <div className={card}>
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <Pulso className="h-3 w-12" />
                <Pulso className="h-6 w-20" />
              </div>
            ))}
          </div>
          <Pulso className="mt-4 h-3 w-full" />
          <Pulso className="mt-2 h-3 w-2/3" />
        </div>
        <div className={`${card} p-5`}>
          <Pulso className="h-5 w-40" />
          <div aria-hidden className="mx-auto mt-4 size-40 rounded-full border-[22px] border-zinc-200 motion-safe:animate-pulse" />
          <div className="mt-4 flex flex-col divide-y divide-zinc-100">
            {Array.from({ length: 3 }, (_, i) => (
              <LinhaEsqueleto key={i} />
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

export type VarianteEsqueleto = 'lista' | 'mes' | 'investimentos'

// Enquanto a tela de um módulo carrega. Padrão: lista; `mes` para as telas com gráfico e números no topo;
// `investimentos` para as duas telas de Investimentos (números, rosca e lista).
export function EsqueletoContas({ variante = 'lista' }: { variante?: VarianteEsqueleto }) {
  return <Moldura>{variante === 'mes' ? <EsqueletoMes /> : variante === 'investimentos' ? <EsqueletoInvestimentos /> : <EsqueletoLista />}</Moldura>
}

// O resumo do topo da tela inicial: três cartões de números e o cartão dos projetos.
function CorpoDoResumoHome() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Pulso key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
      <div className={card}>
        <div className="flex items-center gap-3">
          <Pulso className="size-10 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Pulso className="h-4 w-24" />
            <Pulso className="h-3 w-48" />
          </div>
        </div>
        <Pulso className="mt-4 h-4 w-full" />
        <Pulso className="mt-3 h-1.5 w-full" />
      </div>
    </div>
  )
}

export function EsqueletoResumoHome() {
  return (
    <Moldura>
      <CorpoDoResumoHome />
    </Moldura>
  )
}

// O conteúdo da tela inicial: o resumo e os atalhos das ferramentas.
export function EsqueletoHome() {
  return (
    <Moldura className="flex flex-col gap-3">
      <CorpoDoResumoHome />
      {Array.from({ length: 3 }, (_, i) => (
        <Pulso key={i} className="h-14 rounded-2xl" />
      ))}
    </Moldura>
  )
}

// Um cartão só, para telas de formulário curtas (ex.: configurar o segundo aparelho).
export function EsqueletoCartaoUnico() {
  return (
    <Moldura className={card}>
      <Pulso className="h-5 w-40" />
      <Pulso className="mt-4 h-11 w-full" />
      <Pulso className="mt-3 h-11 w-full" />
    </Moldura>
  )
}
