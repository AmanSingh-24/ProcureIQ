// Unit tests for the quote scoring engine.
import { describe, expect, it } from 'vitest'
import { score } from '../src/engine/score.js'

describe('score', () => {
  it('is defined as a function', () => {
    expect(typeof score).toBe('function')
  })
})
