import { describe, expect, it } from 'vitest'
import { compile } from '../src'

const toJS = (source: string) => compile(source, { from: 'esjs', to: 'js' })

describe('Mate aliases (#21)', () => {
  it('compiles methods and constants through an immutable alias', () => {
    const result = toJS(`
      const m = Mate;
      const a = m.coseno(123);
      const b = m.seno(1);
      const c = m.RAIZ2;
      const d = Mate.coseno(0);
    `)
    expect(new Function(`${result}; return [a, b, c, d]`)()).toEqual([
      Math.cos(123),
      Math.sin(1),
      Math.SQRT2,
      1,
    ])
  })

  it('supports bracket access with a string literal', () => {
    const result = toJS(`
      const m = Mate;
      const a = m['seno'](1);
      const b = m['RAIZ2'];
    `)
    expect(new Function(`${result}; return [a, b]`)()).toEqual([Math.sin(1), Math.SQRT2])
  })

  it('supports a mut declaration that is not reassigned', () => {
    const result = toJS('mut m = Mate; const result = m.raizCuadrada(9);')
    expect(new Function(`${result}; return result`)()).toBe(3)
  })

  it('does not rewrite references to a shadowing alias', () => {
    const result = toJS(`
      const m = Mate;
      funcion local(m) {
        retornar m.coseno(0);
      }
      const a = m.coseno(0);
      const b = local({ coseno: () => 42 });
    `)
    expect(new Function(`${result}; return [a, b]`)()).toEqual([1, 42])
  })

  it('does not rewrite a locally defined Mate object', () => {
    const result = toJS(`
      const Mate = { coseno: () => 42 };
      const m = Mate;
      const result = m.coseno(0);
    `)
    expect(new Function(`${result}; return result`)()).toBe(42)
  })

  it('does not assume an alias still names Mate after reassignment', () => {
    const result = toJS(`
      mut m = Mate;
      m = { coseno: () => 42 };
      const result = m.coseno(0);
    `)
    expect(result).toContain('let m = Mate;')
    expect(result).toContain('m.coseno(0)')
  })

  it('leaves dynamic property access outside this static transformation', () => {
    const result = toJS(`
      const m = Mate;
      const key = 'coseno';
      const result = m[key](0);
    `)
    expect(result).toContain('const m = Mate;')
    expect(result).toContain('m[key](0)')
  })

  it('does not guess the alias type after the compiler lowers optional chaining', () => {
    const result = toJS('const m = Mate; const x = m?.coseno(0);')
    expect(result).toContain('const m = Mate;')
  })

  it('does not capture a locally defined Math', () => {
    const result = toJS(`
      const Math = { cos: () => 42 };
      const m = Mate;
      const x = m.coseno(0);
    `)
    expect(result).toContain('const m = Mate;')
    expect(result).toContain('m.coseno(0)')
  })

  it('reverses statically accessed Math aliases when compiling to EsJS', () => {
    const result = compile('const m = Math; const x = m.cos(123);', {
      from: 'js',
      to: 'esjs',
    })
    expect(result).toContain('const m = Mate;')
    expect(result).toContain('m.coseno(123)')
  })
})
