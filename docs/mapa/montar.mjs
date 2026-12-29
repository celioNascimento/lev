// Monta o mapa visual (uma página HTML só) a partir de docs/mapa.
// Uso, na raiz do repositório: node docs/mapa/montar.mjs > mapa.html
// Depois publique o HTML na página do mapa (ver docs/mapa/README.md).
import { execSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const pasta = dirname(fileURLToPath(import.meta.url))
const ler = (arquivo) => JSON.parse(readFileSync(arquivo, 'utf8'))
const geral = ler(join(pasta, 'geral.json'))
const processos = readdirSync(join(pasta, 'processos'))
  .filter((a) => a.endsWith('.json'))
  .sort()
  .map((a) => ler(join(pasta, 'processos', a)))

let versao = ''
try {
  versao = execSync('git log -1 --format=%h -- docs/mapa', { cwd: join(pasta, '../..') }).toString().trim()
} catch {}

const dados = { ...geral, versao, processos }
// "<" vira \u003c para nenhum texto fechar o <script> da página.
const json = JSON.stringify(dados).replace(/</g, '\\u003c')
const pagina = readFileSync(join(pasta, 'pagina.html'), 'utf8')
if (!pagina.includes('/*__DADOS__*/null')) throw new Error('pagina.html sem o marcador /*__DADOS__*/null')
process.stdout.write(pagina.replace('/*__DADOS__*/null', () => json))
