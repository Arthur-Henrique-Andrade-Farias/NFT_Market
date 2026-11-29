/**
 * Auditoria Lighthouse: 3 medições por página e perfil, mediana por categoria.
 *
 *   npm run build && npm run lighthouse
 *
 * Serve o build otimizado (dist/) com brotli/gzip, como um host de produção (ver
 * scripts/serve.mjs), audita com Chromium headless
 * e grava relatórios HTML/JSON + resumo em lighthouse/reports/.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as chromeLauncher from 'chrome-launcher'
import lighthouse from 'lighthouse'
import { PAGES, PORT, PROFILES, RUNS, TARGETS } from '../lighthouse/config.mjs'
import { startStaticServer } from './serve.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'lighthouse', 'reports')
const origin = `http://localhost:${PORT}`

if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('dist/ não encontrado. Rode "npm run build" antes de "npm run lighthouse".')
  process.exit(1)
}

/**
 * Usa o Chromium instalado pelo Playwright (versão fixada pelo lockfile, logo a
 * auditoria é reproduzível). `CHROME_PATH` permite apontar para outro Chrome.
 */
async function resolveChromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const { chromium } = await import('@playwright/test')
  return chromium.executablePath()
}

// Filtros opcionais para iterar rápido: LH_ONLY=inicio:mobile LH_RUNS=1 (não gravam o resumo oficial).
const only = process.env.LH_ONLY?.split(':')
const runsPerTarget = Number(process.env.LH_RUNS) || RUNS
const partial = Boolean(only) || runsPerTarget !== RUNS

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

const server = await startStaticServer(PORT)
const stop = () => server.close()

try {
  const reportDir = partial ? join(outDir, 'tmp') : outDir
  rmSync(reportDir, { recursive: true, force: true })
  mkdirSync(reportDir, { recursive: true })
  const chromePath = await resolveChromePath()
  const results = []
  let chromeVersion = ''

  for (const page of PAGES) {
    for (const [profile, config] of Object.entries(PROFILES)) {
      if (only && (only[0] !== page.id || (only[1] && only[1] !== profile))) continue
      const runs = []
      for (let run = 1; run <= runsPerTarget; run++) {
        // Perfil de Chrome novo a cada medição: sem cache nem service worker anterior.
        // Perfil passado direto ao Chromium: no WSL o chrome-launcher converteria o caminho
        // para o formato do Windows e criaria a pasta dentro do projeto.
        const userDataDir = mkdtempSync(join(os.tmpdir(), 'lighthouse-profile-'))
        const chrome = await chromeLauncher.launch({
          chromePath,
          userDataDir: false,
          chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${userDataDir}`],
        })
        try {
          const result = await lighthouse(`${origin}${page.path}`, { port: chrome.port, output: ['html', 'json'], logLevel: 'error' }, config)
          const { lhr, report } = result
          const base = join(reportDir, `${page.id}-${profile}-run${run}`)
          writeFileSync(`${base}.report.html`, report[0])
          writeFileSync(`${base}.report.json`, report[1])
          chromeVersion = lhr.environment.hostUserAgent
          const entry = {
            run,
            scores: Object.fromEntries(Object.keys(TARGETS).map((id) => [id, Math.round((lhr.categories[id]?.score ?? 0) * 100)])),
            lcpMs: Math.round(lhr.audits['largest-contentful-paint'].numericValue),
            cls: Number(lhr.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
            tbtMs: Math.round(lhr.audits['total-blocking-time'].numericValue),
          }
          runs.push(entry)
          console.log(`${page.label} · ${profile} · medição ${run}:`, JSON.stringify(entry.scores), `LCP ${entry.lcpMs} ms, CLS ${entry.cls}, TBT ${entry.tbtMs} ms`)
        } finally {
          await chrome.kill()
          rmSync(userDataDir, { recursive: true, force: true })
        }
      }
      results.push({
        page: page.id,
        label: page.label,
        path: page.path,
        profile,
        runs,
        median: {
          scores: Object.fromEntries(Object.keys(TARGETS).map((id) => [id, median(runs.map((entry) => entry.scores[id]))])),
          lcpMs: median(runs.map((entry) => entry.lcpMs)),
          cls: median(runs.map((entry) => entry.cls)),
          tbtMs: median(runs.map((entry) => entry.tbtMs)),
        },
      })
    }
  }

  if (partial) process.exit(0)

  const pkg = (name) => JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version
  const environment = {
    date: new Date().toISOString(),
    lighthouse: pkg('lighthouse'),
    chromeLauncher: pkg('chrome-launcher'),
    vite: pkg('vite'),
    node: process.version,
    chrome: chromeVersion,
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    cpu: `${os.cpus()[0]?.model ?? 'desconhecida'} × ${os.cpus().length}`,
    memoryGb: Math.round(os.totalmem() / 1024 ** 3),
    server: 'scripts/serve.mjs — estático com brotli/gzip e cache imutável em /assets, localhost',
    mocks: 'ativos, cenário "default" (latência fixa de 120 ms)',
    runsPerTarget: RUNS,
  }
  writeFileSync(join(outDir, 'summary.json'), `${JSON.stringify({ environment, targets: TARGETS, results }, null, 2)}\n`)

  const mark = (id, value) => `${value} ${value >= TARGETS[id] ? '✅' : '❌'}`
  const lines = [
    '# Lighthouse — resumo (mediana de 3 medições)',
    '',
    `Metas: Performance ≥ ${TARGETS.performance}, Accessibility ≥ ${TARGETS.accessibility}, Best Practices ≥ ${TARGETS['best-practices']}, SEO ≥ ${TARGETS.seo}.`,
    '',
    '| Página | Perfil | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...results.map(
      (r) =>
        `| ${r.label} | ${r.profile} | ${mark('performance', r.median.scores.performance)} | ${mark('accessibility', r.median.scores.accessibility)} | ${mark('best-practices', r.median.scores['best-practices'])} | ${mark('seo', r.median.scores.seo)} | ${r.median.lcpMs} ms | ${r.median.cls} | ${r.median.tbtMs} ms |`,
    ),
    '',
    '## Medições individuais',
    '',
    '| Página | Perfil | # | Perf. | A11y | BP | SEO | LCP | CLS | TBT |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...results.flatMap((r) =>
      r.runs.map(
        (run) =>
          `| ${r.label} | ${r.profile} | ${run.run} | ${run.scores.performance} | ${run.scores.accessibility} | ${run.scores['best-practices']} | ${run.scores.seo} | ${run.lcpMs} ms | ${run.cls} | ${run.tbtMs} ms |`,
      ),
    ),
    '',
    '## Ambiente',
    '',
    ...Object.entries(environment).map(([key, value]) => `- **${key}**: ${value}`),
    '',
  ]
  writeFileSync(join(outDir, 'summary.md'), lines.join('\n'))
  console.log(`\nRelatórios em ${outDir}`)
  const failed = results.some((r) => Object.keys(TARGETS).some((id) => r.median.scores[id] < TARGETS[id]))
  process.exitCode = failed ? 1 : 0
} finally {
  stop()
  server.closeAllConnections?.()
}
