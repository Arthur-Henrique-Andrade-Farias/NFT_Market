/**
 * Aritmética de ETH sem ponto flutuante.
 *
 * Valores trafegam como strings decimais ("1.25") e são convertidos para wei
 * (BigInt, 18 casas) em qualquer cálculo. Nunca passam por `number`.
 */
const DECIMALS = 18
const UNIT = 10n ** BigInt(DECIMALS)
const ETH_PATTERN = /^\d+(\.\d{1,18})?$/

export function isEthString(value: string): boolean {
  return ETH_PATTERN.test(value)
}

export function toWei(value: string): bigint {
  if (!isEthString(value)) throw new Error(`Valor ETH inválido: "${value}"`)
  const [whole = '0', fraction = ''] = value.split('.')
  return BigInt(whole) * UNIT + BigInt(fraction.padEnd(DECIMALS, '0'))
}

export function fromWei(wei: bigint): string {
  const negative = wei < 0n
  const abs = negative ? -wei : wei
  const whole = abs / UNIT
  const fraction = (abs % UNIT).toString().padStart(DECIMALS, '0').replace(/0+$/, '')
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`
}

export function addEth(...values: string[]): string {
  return fromWei(values.reduce((sum, value) => sum + toWei(value), 0n))
}

export function subEth(a: string, b: string): string {
  return fromWei(toWei(a) - toWei(b))
}

export function mulEth(value: string, quantity: number): string {
  if (!Number.isInteger(quantity)) throw new Error('Quantidade deve ser inteira')
  return fromWei(toWei(value) * BigInt(quantity))
}

/** Aplica um percentual em basis points (1000 = 10%), arredondando para baixo em wei. */
export function percentOfEth(value: string, basisPoints: number): string {
  return fromWei((toWei(value) * BigInt(basisPoints)) / 10_000n)
}

export function compareEth(a: string, b: string): number {
  const diff = toWei(a) - toWei(b)
  return diff === 0n ? 0 : diff > 0n ? 1 : -1
}

/**
 * Formata para exibição preservando a precisão: no mínimo 2 casas e todas as
 * casas significativas existentes (nada é arredondado).
 */
export function formatEth(value: string): string {
  const [whole = '0', fraction = ''] = fromWei(toWei(value)).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${grouped},${fraction.padEnd(2, '0')} ETH`
}
