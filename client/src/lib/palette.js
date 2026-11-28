// One colour per faculty so department heads can scan who teaches what.
const P = {
  'M. Santos': ['#fbe9ee', '#8a1538'], 'A. Cruz':   ['#fff1cf', '#c58a00'],
  'J. Reyes':  ['#e7f3ec', '#2f8f5b'], 'L. Garcia': ['#efe8f6', '#6d4aa0'],
  'M. Lim':    ['#e8f0fa', '#2f6db3'],
}
export const colorFor = name => P[name] || ['#f1f1f1', '#888']
