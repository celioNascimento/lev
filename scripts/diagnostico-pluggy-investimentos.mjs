// Diagnóstico SÓ DE LEITURA: mostra quais campos de investimento o Pluggy realmente preenche em cada conexão.
// Imprime apenas nomes de campos, contagens e tipos de valor (number/string/null). Não imprime saldos, nomes,
// ids nem chaves, então o resultado pode ser colado no chat. Não grava nada em lugar nenhum.
//
// Como rodar (na pasta do projeto, com seu .env.local já preenchido):
//   node --env-file=.env.local scripts/diagnostico-pluggy-investimentos.mjs

const BASE = 'https://api.pluggy.ai'

export function tipoDoValor(v) {
  if (v === null || v === undefined) return 'vazio'
  if (Array.isArray(v)) return v.length === 0 ? 'lista vazia' : 'lista'
  if (typeof v === 'object') return Object.keys(v).length === 0 ? 'objeto vazio' : 'objeto'
  return typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? typeof v : 'outro'
}

// Por tipo/subtipo: quantos itens e, para cada campo, quantos vieram preenchidos.
export function resumirInvestimentos(lista) {
  const grupos = new Map()
  for (const i of lista) {
    const chave = `${i.type ?? '?'} / ${i.subtype ?? '?'}`
    const g = grupos.get(chave) ?? { itens: 0, campos: new Map() }
    g.itens++
    for (const [campo, valor] of Object.entries(i)) {
      if (campo === 'transactions') continue
      const c = g.campos.get(campo) ?? { preenchido: 0, tipos: new Set() }
      const t = tipoDoValor(valor)
      if (t !== 'vazio' && t !== 'lista vazia' && t !== 'objeto vazio') c.preenchido++
      c.tipos.add(t)
      g.campos.set(campo, c)
    }
    grupos.set(chave, g)
  }
  return grupos
}

export function resumirMovimentos(movs) {
  const contar = (campo) => {
    const m = new Map()
    for (const x of movs) m.set(String(x[campo] ?? 'vazio'), (m.get(String(x[campo] ?? 'vazio')) ?? 0) + 1)
    return Object.fromEntries(m)
  }
  return { quantidade: movs.length, tipos: contar('type'), sentidos: contar('movementType'), camposVistos: [...new Set(movs.flatMap((x) => Object.keys(x)))].sort() }
}

async function pegar(caminho, chave) {
  const r = await fetch(`${BASE}${caminho}`, { headers: chave ? { 'X-API-KEY': chave } : {} })
  if (!r.ok) throw new Error(`O Pluggy respondeu ${r.status} em ${caminho.split('?')[0]}`)
  return r.json()
}

async function principal() {
  const { PLUGGY_CLIENT_ID: clientId, PLUGGY_CLIENT_SECRET: clientSecret } = process.env
  const ids = [...new Set(`${process.env.PLUGGY_ITEM_ID ?? ''},${process.env.PLUGGY_ITEM_IDS ?? ''}`.split(',').map((s) => s.trim()).filter(Boolean))]
  if (!clientId || !clientSecret || ids.length === 0) throw new Error('Faltam PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET ou PLUGGY_ITEM_IDS no .env.local.')
  const auth = await fetch(`${BASE}/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, clientSecret }) })
  if (!auth.ok) throw new Error(`Falha ao autenticar no Pluggy (${auth.status}).`)
  const { apiKey } = await auth.json()

  for (const [n, id] of ids.entries()) {
    const item = await pegar(`/items/${encodeURIComponent(id)}`, apiKey)
    const lista = (await pegar(`/investments?itemId=${encodeURIComponent(id)}&pageSize=500`, apiKey)).results ?? []
    console.log(`\n=== Conexão ${n + 1} · banco: ${item.connector?.name ?? '?'} · ${lista.length} investimentos ===`)
    for (const [chave, g] of resumirInvestimentos(lista)) {
      console.log(`\n${chave} (${g.itens})`)
      for (const [campo, c] of [...g.campos].sort()) console.log(`  ${campo.padEnd(24)} ${String(c.preenchido).padStart(3)}/${g.itens}  ${[...c.tipos].join(', ')}`)
    }
    // Movimentos: só de 1 investimento de cada tipo, para ver os tipos de movimento sem puxar tudo.
    const vistos = new Set()
    for (const i of lista) {
      const chave = `${i.type}/${i.subtype}`
      if (vistos.has(chave)) continue
      vistos.add(chave)
      try {
        const movs = (await pegar(`/investments/${encodeURIComponent(i.id)}/transactions?pageSize=500`, apiKey)).results ?? []
        console.log(`\nMovimentos de 1 investimento ${chave}:`, JSON.stringify(resumirMovimentos(movs)))
      } catch (e) {
        console.log(`\nMovimentos de 1 investimento ${chave}: ${e.message}`)
      }
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
