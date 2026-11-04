import assert from 'node:assert/strict'

const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype'])
const numericSyntax = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
const MAX_CHUNK = 65536

// Tooling for hash-pinned inventory JSON. It emits one direct array's rows and
// drops consumed root-array references; it is not a general untrusted runtime.
export function createInventoryArrayProjector(Parser, options) {
  assert.equal(typeof Parser, 'function')
  assert.ok(options && typeof options === 'object' && !Array.isArray(options))
  const { arrayKey, expectedCount, maxExpandedBytes, maxRowBytes, maxDepth } = options
  assert.ok(typeof arrayKey === 'string' && arrayKey.length > 0 && arrayKey.length <= 128 && !forbiddenKeys.has(arrayKey))
  assert.ok(Number.isSafeInteger(expectedCount) && expectedCount >= 0 && expectedCount <= 300000)
  assert.ok(Number.isSafeInteger(maxExpandedBytes) && maxExpandedBytes >= 1 && maxExpandedBytes <= 128 * 1024 * 1024)
  assert.ok(Number.isSafeInteger(maxRowBytes) && maxRowBytes >= 1 && maxRowBytes <= MAX_CHUNK)
  assert.ok(Number.isSafeInteger(maxDepth) && maxDepth >= 1 && maxDepth <= 64)
  const C = Parser.C
  for (const name of ['START', 'VALUE', 'KEY', 'OBJECT', 'ARRAY', 'STRING', 'NUMBER', 'COMMA', 'COLON', 'LEFT_BRACE', 'RIGHT_BRACE', 'LEFT_BRACKET', 'RIGHT_BRACKET']) {
    assert.ok(Number.isSafeInteger(C?.[name]), 'Pinned parser token contract is missing')
  }
  const parser = new Parser()
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const objectKeys = new WeakMap()
  let expandedBytes = 0, rowCount = 0, rootCount = 0, arrayCount = 0
  let queue = [], finished, failure, activeRow, previousToken
  let stringValue = parser.string, tokenKind, stringEncodedBytes = 0

  const selectedValueContext = () => parser.mode === C.ARRAY && parser.state === C.VALUE
    && parser.stack.length === 2 && parser.stack[1].key === arrayKey

  // The pinned tokenizer distinguishes numeric and quoted string starts through
  // its string reset. Keep this per-instance: do not patch shared prototypes.
  Object.defineProperty(parser, 'string', {
    configurable: true,
    get() { return stringValue },
    set(value) {
      if (value === undefined) {
        stringValue = value; tokenKind = undefined; stringEncodedBytes = 0
        return
      }
      if (tokenKind === undefined) {
        assert.equal(rootCount, 0, 'A token follows the completed JSON root')
        tokenKind = value === '' ? 'string' : 'number'
        stringEncodedBytes = 0
        assert.ok(!selectedValueContext(), 'Selected inventory rows must be objects')
      }
      if (tokenKind === 'number') assert.ok(value.length <= 128, 'Numeric token is too long')
      stringValue = value
    },
  })

  // Validate each escape before jsonparse can convert an unpaired UTF-16 unit
  // through Buffer. The pinned tokenizer also admits punctuation as hex digits.
  let unicodeValue = parser.unicode, pairReady = false
  Object.defineProperty(parser, 'unicode', {
    configurable: true,
    get() { return unicodeValue },
    set(value) {
      if (value !== undefined) {
        assert.ok(typeof value === 'string' && /^[0-9a-f]{0,4}$/i.test(value), 'Invalid Unicode escape')
        if (value.length === 0) pairReady = false
        if (value.length === 4) {
          const code = Number.parseInt(value, 16)
          const low = code >= 0xdc00 && code <= 0xdfff
          assert.ok(this.highSurrogate === undefined ? !low : low, 'An escaped surrogate is unpaired')
          pairReady = this.highSurrogate !== undefined
        }
      }
      unicodeValue = value
    },
  })

  function retainStringBytes(cost) {
    assert.equal(tokenKind, 'string')
    const limit = Math.min(MAX_CHUNK, activeRow ? maxRowBytes - activeRow.bytes - 2 : MAX_CHUNK)
    assert.ok(cost >= 0 && stringEncodedBytes + cost <= limit, 'String exceeds the inventory row/string bound')
    stringEncodedBytes += cost
  }
  const appendChar = parser.appendStringChar
  parser.appendStringChar = function (char) {
    assert.equal(this.highSurrogate, undefined, 'An escaped high surrogate must be followed immediately by its low surrogate')
    retainStringBytes(Buffer.byteLength(JSON.stringify(String.fromCharCode(char)), 'utf8') - 2)
    return appendChar.call(this, char)
  }
  const appendBuffer = parser.appendStringBuf
  parser.appendStringBuf = function (buffer, start, end) {
    assert.ok(this.highSurrogate === undefined || pairReady, 'An escaped high surrogate must be followed immediately by its low surrogate')
    pairReady = false
    const piece = buffer.subarray(start ?? 0, end ?? buffer.length)
    retainStringBytes(Buffer.byteLength(JSON.stringify(piece.toString('utf8')), 'utf8') - 2)
    return appendBuffer.call(this, buffer, start, end)
  }

  const originalToken = parser.onToken
  parser.onToken = function (token, value) {
    assert.equal(rootCount, 0, 'A token follows the completed JSON root')
    if (this.stack.length === 0 && this.mode === undefined && this.state === C.VALUE) {
      assert.equal(token, C.LEFT_BRACE, 'Inventory JSON must have one object root')
    }
    const opening = token === C.LEFT_BRACE || token === C.LEFT_BRACKET
    const closing = token === C.RIGHT_BRACE || token === C.RIGHT_BRACKET
    if (opening) assert.ok(this.stack.length + 1 <= maxDepth, 'Inventory nesting exceeds its bound')
    if (closing) assert.ok(previousToken !== C.COMMA && previousToken !== C.COLON, 'A container ends after a comma or missing value')
    if (tokenKind === 'number' && (token === C.NUMBER || token === C.STRING)) {
      assert.ok(token === C.NUMBER && numericSyntax.test(stringValue) && Number.isFinite(value)
        && (!Number.isInteger(value) || Number.isSafeInteger(value)), 'Invalid or unsafe JSON numeric token')
    }
    if (token === C.STRING) {
      assert.equal(this.highSurrogate, undefined, 'An escaped surrogate pair is unfinished')
      assert.equal(stringEncodedBytes, Buffer.byteLength(JSON.stringify(value), 'utf8') - 2, 'Decoded string accounting changed')
    }
    if (this.mode === C.OBJECT && this.state === C.KEY && token === C.STRING) {
      assert.ok(!forbiddenKeys.has(value), 'Prototype-sensitive JSON key is unavailable')
      const keys = objectKeys.get(this.value) ?? new Set()
      assert.ok(!keys.has(value), 'Duplicate JSON object key')
      keys.add(value); objectKeys.set(this.value, keys)
    }
    if (selectedValueContext() && token !== C.RIGHT_BRACKET) {
      assert.equal(token, C.LEFT_BRACE, 'Selected inventory rows must be objects')
      assert.equal(activeRow, undefined)
      activeRow = { bytes: 0 }
    }
    if (activeRow) {
      let cost
      if (token === C.STRING || token === C.NUMBER || token === C.TRUE || token === C.FALSE || token === C.NULL) {
        cost = Buffer.byteLength(JSON.stringify(value), 'utf8')
      } else {
        assert.ok([C.LEFT_BRACE, C.RIGHT_BRACE, C.LEFT_BRACKET, C.RIGHT_BRACKET, C.COLON, C.COMMA].includes(token))
        cost = 1
      }
      assert.ok(activeRow.bytes + cost <= maxRowBytes, 'Inventory row exceeds its byte bound')
      activeRow.bytes += cost
    }
    previousToken = token
    return originalToken.call(this, token, value)
  }

  parser.onValue = function (value) {
    if (this.stack.length === 2 && Array.isArray(this.value)) {
      if (this.stack[1].key === arrayKey) {
        assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), 'Selected inventory rows must be objects')
        assert.ok(activeRow, 'An inventory row completed outside its byte budget')
        assert.equal(Buffer.byteLength(JSON.stringify(value), 'utf8'), activeRow.bytes, 'Inventory row accounting changed')
        assert.equal(this.key, rowCount, 'Inventory row order changed')
        assert.ok(rowCount < expectedCount, 'Inventory has too many rows')
        rowCount += 1
        queue.push(value)
        assert.ok(queue.length <= MAX_CHUNK / 2, 'Chunk row queue exceeds its bound')
        activeRow = undefined
      }
      // Keep the parser's next index while releasing each completed row.
      this.value[this.key] = undefined
    } else if (this.stack.length === 1) {
      if (this.key === arrayKey) {
        assert.ok(Array.isArray(value), 'Selected root property must be an array')
        assert.equal(arrayCount, 0, 'Selected root array is duplicated')
        assert.equal(value.length, rowCount)
        arrayCount += 1
      }
      // Completed metadata and other root arrays need not stay in memory.
      delete this.value[this.key]
    } else if (this.stack.length === 0) {
      assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Inventory JSON must have an object root')
      rootCount += 1
      assert.equal(rootCount, 1)
    }
  }
  parser.onError = error => { throw error }

  function fail(error) {
    failure ??= error
    queue = []; activeRow = undefined; stringValue = undefined; tokenKind = undefined
    parser.value = undefined; parser.stack.length = 0
    parser.stringBufferOffset = 0; parser.highSurrogate = undefined
    unicodeValue = undefined; pairReady = false
    return failure
  }
  return Object.freeze({
    write(chunk) {
      if (failure) throw failure
      try {
        assert.equal(finished, undefined, 'Cannot write after finishing the inventory')
        assert.ok(chunk instanceof Uint8Array, 'Inventory chunks must be byte arrays')
        assert.ok(chunk.byteLength <= MAX_CHUNK, 'Inventory chunk exceeds 65,536 bytes')
        assert.ok(expandedBytes + chunk.byteLength <= maxExpandedBytes, 'Expanded inventory exceeds its byte bound')
        expandedBytes += chunk.byteLength
        const text = decoder.decode(chunk, { stream: true })
        if (text.length > 0) parser.write(Buffer.from(text, 'utf8'))
        assert.equal(parser.bytes_remaining, 0, 'UTF-8 decoder supplied a partial character')
        const rows = queue; queue = []
        return rows
      } catch (error) { throw fail(error) }
    },
    finish() {
      if (failure) throw failure
      if (finished) return finished
      try {
        const tail = decoder.decode()
        if (tail.length > 0) parser.write(Buffer.from(tail, 'utf8'))
        parser.write(Buffer.from('\n')) // Flush a trailing numeric token; not input data.
        assert.equal(parser.tState, C.START, 'JSON tokenizer is unfinished')
        assert.equal(parser.stack.length, 0, 'JSON container is unfinished')
        assert.equal(parser.state, C.VALUE)
        assert.equal(rootCount, 1, 'Inventory root is missing')
        assert.equal(arrayCount, 1, 'Selected root array is missing')
        assert.equal(rowCount, expectedCount, 'Inventory has too few rows')
        assert.equal(activeRow, undefined)
        assert.equal(queue.length, 0, 'A row remained unreported at end of input')
        finished = Object.freeze({ rowCount, rootCount, arrayCount, complete: true })
        return finished
      } catch (error) { throw fail(error) }
    },
  })
}
