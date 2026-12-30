const TOKENS =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(await|async|const|let|return|function|new|if|else|for|of|export|default)\b|(#[\da-f]{3,8}\b|\b\d[\d_.]*(?:px|s|ms|rem|%)?|\b(?:true|false|null)\b)|[&<>]/gi
const NAMES = ['comment', 'string', 'keyword', 'number']
const SAFE = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

const safe = (text) => text.replace(/[&<>]/g, (c) => SAFE[c])

/** Colours for the editor, enough for short JavaScript and CSS files. */
export const paint = (code) =>
  code.replace(TOKENS, (text, ...groups) => {
    const kind = NAMES[groups.slice(0, 4).findIndex(Boolean)]
    return kind ? `<i class="${kind}">${safe(text)}</i>` : safe(text)
  })
