import type { SupabaseClient } from '@supabase/supabase-js'

// Só `casas` não tem a coluna casa_id: é a tabela que diz quais casas a pessoa tem.
const SEM_CASA_ID = new Set(['casas'])

// Devolve um cliente que, em toda leitura (`from(tabela).select(...)`), acrescenta "casa_id in (...)".
// O banco (RLS) continua sendo a barreira de segurança; isto só decide o que cada espaço MOSTRA.
// null = sem filtro. Gravações e leituras depois de insert/update não passam por aqui.
export function comFiltroDeEspaco(db: SupabaseClient, casaIds: string[] | null): SupabaseClient {
  if (casaIds === null) return db
  return new Proxy(db, {
    get(alvo, prop) {
      const valor = Reflect.get(alvo, prop, alvo)
      if (prop !== 'from') return typeof valor === 'function' ? valor.bind(alvo) : valor
      return (tabela: string) => {
        const construtor = alvo.from(tabela)
        if (SEM_CASA_ID.has(tabela)) return construtor
        return new Proxy(construtor, {
          get(c, p) {
            const v = Reflect.get(c, p, c)
            if (typeof v !== 'function') return v
            if (p === 'select') return (...args: unknown[]) => (v.apply(c, args) as { in: (coluna: string, ids: string[]) => unknown }).in('casa_id', casaIds)
            return v.bind(c)
          },
        })
      }
    },
  })
}
