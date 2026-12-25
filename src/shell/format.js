/** @type {Map<string, Intl.NumberFormat>} */
const cache = new Map()
/** @param {number} digits @param {Intl.NumberFormatOptions} [extra] */
function formatter(digits, extra = {}) {
  const key = digits + JSON.stringify(extra)
  let found = cache.get(key)
  if (!found) cache.set(key, (found = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, ...extra })))
  return found
}

/** @param {number} value */
export const num = (value, digits = 2) => formatter(digits).format(value)
/** With a sign, and a real minus. @param {number} value */
export const signed = (value, digits = 2) => formatter(digits, { signDisplay: 'exceptZero' }).format(value).replace('-', '−')
/** @param {number} value */
export const percent = (value, digits = 2) => `${signed(value * 100, digits)} %`
/** 1.2M, 340K. With `least` digits a column of them stays aligned. @param {number} value */
export const short = (value, digits = 1, least = 0) => formatter(digits, { notation: 'compact', minimumFractionDigits: least }).format(value).replace('-', '−')
/** An amount with all the digits it has, up to `most` @param {number} value @param {number} most */
export const quantity = (value, most) => formatter(Math.min(2, most), { maximumFractionDigits: most }).format(value)
/** @param {number} time */
export const clock = (time, seconds = true) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) })
/** @param {number} value @returns {'up' | 'down'} */
export const tone = (value) => (value < 0 ? 'down' : 'up')
