/**
 * Gera a arte dos NFTs (SVG) e a tabela de traits usada pelas fixtures.
 *
 * Os assets originais do Figma não puderam ser exportados (ver ARCHITECTURE.md),
 * então a coleção é desenhada proceduralmente, de forma determinística:
 * a mesma execução sempre produz os mesmos arquivos.
 *
 *   node scripts/generate-nft-art.mjs
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'nfts')
const traitsFile = join(root, 'src', 'mocks', 'fixtures', 'nft-traits.json')

const FURS = [
  { id: 'castanho', label: 'Castanho', fur: '#7a4a2b', dark: '#55301a', face: '#d9a373' },
  { id: 'cinza', label: 'Cinza', fur: '#8d8f96', dark: '#63656c', face: '#cfc9c4' },
  { id: 'preto', label: 'Preto', fur: '#3a3436', dark: '#221d1f', face: '#8a7468' },
  { id: 'dourado', label: 'Dourado', fur: '#d98f2f', dark: '#a8641a', face: '#f3c98a' },
  { id: 'ruivo', label: 'Ruivo', fur: '#a8502a', dark: '#7a3418', face: '#e8b088' },
]
const BACKGROUNDS = [
  { id: 'creme', label: 'Creme', color: '#e9dfc4' },
  { id: 'menta', label: 'Menta', color: '#bfd8cc' },
  { id: 'areia', label: 'Areia', color: '#e6cfa3' },
  { id: 'ceu', label: 'Céu', color: '#bcd3e0' },
  { id: 'rosa', label: 'Rosa antigo', color: '#e3c4bd' },
]
const OUTFITS = [
  { id: 'varsity', label: 'Jaqueta varsity', color: '#2f7d4f', trim: '#f1e7d2' },
  { id: 'moletom', label: 'Moletom', color: '#7b62b5', trim: '#5d4792' },
  { id: 'trench', label: 'Trench coat', color: '#e7dcc3', trim: '#3d4a45' },
  { id: 'gola', label: 'Gola alta', color: '#f0e6d0', trim: '#cdbf9f' },
  { id: 'jeans', label: 'Jaqueta jeans', color: '#4a6c9b', trim: '#2f4a72' },
]
const ACCESSORIES = [
  { id: 'oculos', label: 'Óculos escuros' },
  { id: 'bucket', label: 'Chapéu bucket' },
  { id: 'fones', label: 'Fones de ouvido' },
  { id: 'gorro', label: 'Gorro' },
  { id: 'coroa', label: 'Coroa' },
  { id: 'nenhum', label: 'Nenhum' },
]

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function accessory(id, fur) {
  switch (id) {
    case 'oculos':
      return `<g><rect x="196" y="262" width="92" height="62" rx="28" fill="#1c2a25"/><rect x="312" y="262" width="92" height="62" rx="28" fill="#1c2a25"/><rect x="284" y="282" width="32" height="10" fill="#1c2a25"/><ellipse cx="226" cy="282" rx="16" ry="9" fill="#4f8a72" opacity=".7"/><ellipse cx="342" cy="282" rx="16" ry="9" fill="#4f8a72" opacity=".7"/></g>`
    case 'bucket':
      return `<g><path d="M186 214 Q300 96 414 214 L424 236 Q300 196 176 236 Z" fill="#b9bd9c"/><path d="M146 238 Q300 176 454 238 Q300 262 146 238 Z" fill="#9ea283"/></g>`
    case 'fones':
      return `<g><path d="M168 300 Q300 60 432 300" fill="none" stroke="#2c6b57" stroke-width="20" stroke-linecap="round"/><rect x="140" y="268" width="44" height="88" rx="20" fill="#2c6b57"/><rect x="416" y="268" width="44" height="88" rx="20" fill="#2c6b57"/></g>`
    case 'gorro':
      return `<g><path d="M184 232 Q300 88 416 232 Z" fill="#c8553d"/><rect x="176" y="214" width="248" height="34" rx="15" fill="#a13f2b"/><circle cx="300" cy="140" r="20" fill="#f1e7d2"/></g>`
    case 'coroa':
      return `<g><path d="M212 214 L224 138 L262 186 L300 124 L338 186 L376 138 L388 214 Z" fill="#e9b949"/><rect x="212" y="204" width="176" height="20" rx="6" fill="#c7962a"/><circle cx="300" cy="170" r="9" fill="#c8553d"/></g>`
    default:
      return `<path d="M250 182 Q300 148 350 182 Q300 170 250 182 Z" fill="${fur.dark}"/>`
  }
}

function ape({ fur, bg, outfit, acc }, view) {
  // Vistas: 0 retrato, 1 close, 2 fundo alternativo, 3 monocromático.
  const viewBox = view === 1 ? '110 150 380 380' : '0 0 600 600'
  const background = view === 2 ? '#2b1b16' : bg.color
  const filter = view === 3 ? ' filter="url(#mono)"' : ''
  const eyes =
    acc.id === 'oculos'
      ? ''
      : `<circle cx="248" cy="292" r="15" fill="#1d1513"/><circle cx="352" cy="292" r="15" fill="#1d1513"/><circle cx="253" cy="287" r="5" fill="#fff"/><circle cx="357" cy="287" r="5" fill="#fff"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="600" height="600">
<defs><filter id="mono"><feColorMatrix type="saturate" values="0.08"/></filter></defs>
<g${filter}>
<rect width="600" height="600" fill="${background}"/>
<circle cx="300" cy="300" r="212" fill="#fff" opacity=".16"/>
<path d="M92 600 Q112 452 232 432 L368 432 Q488 452 508 600 Z" fill="${outfit.color}"/>
<path d="M232 432 L300 512 L368 432 L346 424 L300 470 L254 424 Z" fill="${outfit.trim}"/>
<rect x="262" y="392" width="76" height="64" rx="22" fill="${fur.dark}"/>
<circle cx="166" cy="298" r="46" fill="${fur.fur}"/><circle cx="166" cy="298" r="25" fill="${fur.face}"/>
<circle cx="434" cy="298" r="46" fill="${fur.fur}"/><circle cx="434" cy="298" r="25" fill="${fur.face}"/>
<ellipse cx="300" cy="296" rx="132" ry="142" fill="${fur.fur}"/>
<path d="M204 286 Q204 230 252 232 Q300 250 348 232 Q396 230 396 286 Q420 392 300 414 Q180 392 204 286 Z" fill="${fur.face}"/>
${eyes}
<ellipse cx="300" cy="356" rx="60" ry="40" fill="${fur.face}"/>
<ellipse cx="286" cy="340" rx="6" ry="8" fill="${fur.dark}"/><ellipse cx="314" cy="340" rx="6" ry="8" fill="${fur.dark}"/>
<path d="M262 372 Q300 392 338 372" fill="none" stroke="${fur.dark}" stroke-width="7" stroke-linecap="round"/>
${accessory(acc.id, fur)}
</g>
<rect x="9" y="9" width="582" height="582" fill="none" stroke="#f3ead6" stroke-width="18"/>
</svg>
`
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
mkdirSync(dirname(traitsFile), { recursive: true })

const random = mulberry32(20260908)
const pick = (list) => list[Math.floor(random() * list.length)]
const seen = new Set()
const traits = []
while (traits.length < 36) {
  const combo = { fur: pick(FURS), bg: pick(BACKGROUNDS), outfit: pick(OUTFITS), acc: pick(ACCESSORIES) }
  const key = `${combo.fur.id}-${combo.outfit.id}-${combo.acc.id}`
  if (seen.has(key)) continue
  seen.add(key)
  const index = String(traits.length + 1).padStart(2, '0')
  for (let view = 0; view < 4; view++) {
    writeFileSync(join(outDir, `ape-${index}-${view}.svg`), ape(combo, view))
  }
  traits.push({
    index,
    fur: combo.fur.label,
    background: combo.bg.label,
    outfit: combo.outfit.label,
    accessory: combo.acc.label,
  })
}
writeFileSync(traitsFile, `${JSON.stringify(traits, null, 2)}\n`)
console.log(`Gerados ${traits.length * 4} SVGs em public/nfts e ${traits.length} traits.`)
