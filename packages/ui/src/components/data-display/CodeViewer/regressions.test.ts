import { describe, expect, it } from 'vitest'
import { tokenize } from './tokenize'

const types = (source: string) => tokenize(source, 'shell')[1]!.map((t) => t.type)

describe('shell tokenizer', () => {
  it.each(["echo it\\'s", 'echo \\"x', "echo $'a\\'b'", 'x=$((1<<n))', '(( y = 1<<m ))'])('%s does not open a string on the next line', (first) => {
    expect(types(`${first}\necho done`)).toContain('function')
  })

  it('still reads a heredoc body as a string', () => {
    expect(tokenize('cat <<EOF\nbody\nEOF', 'shell')[1]).toEqual([{ type: 'string', text: 'body' }])
  })
})

describe('toml tokenizer', () => {
  it('reads a long dotted run without = in linear time', () => {
    const source = 'a.'.repeat(40_000)
    const start = performance.now()
    const line = tokenize(source, 'toml')[0]!
    expect(performance.now() - start).toBeLessThan(2000)
    expect(line.map((t) => t.text).join('')).toBe(source)
  })

  it('still reads keys, numbers and dates', () => {
    expect(tokenize('a.b = 3.14', 'toml')[0]!.map((t) => t.type)).toEqual(['key', 'plain', 'operator', 'plain', 'number'])
    expect(tokenize('x = [a, 1979-05-27]', 'toml')[0]!.some((t) => t.type === 'number')).toBe(true)
  })
})
