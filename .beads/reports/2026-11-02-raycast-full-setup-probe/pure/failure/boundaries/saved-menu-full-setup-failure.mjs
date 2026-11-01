import { createHash } from 'node:crypto'
import { types } from 'node:util'

const ownDescriptor = Object.getOwnPropertyDescriptor, hasOwn = Object.hasOwn
const freeze = Object.freeze, isProxy = types.isProxy, isNativeError = types.isNativeError

/**
 * Retain at most4KiB of UTF8 diagnostics. Never evaluate stack/message/code getters.
 * Only the retained prefix is hashed; there is no full-message buffer or digest.
 */
export function describeFullSetupFailure(reason) {
  let text, messageSource, reasonKind, codePrefix = null
  if (isProxy(reason)) reasonKind = 'proxy'
  else if (isNativeError(reason)) reasonKind = 'native-error'
  else reasonKind = reason === null ? 'null' : typeof reason

  if (reasonKind === 'native-error') {
    const message = ownDescriptor(reason, 'message'), code = ownDescriptor(reason, 'code')
    if (message && hasOwn(message, 'value') && typeof message.value === 'string') {
      text = message.value; messageSource = 'own-message-data'
    } else {
      text = 'Native error without an own data message'; messageSource = 'unavailable-own-message'
    }
    if (code && hasOwn(code, 'value') && typeof code.value === 'string') codePrefix = code.value.slice(0, 64)
  } else if (reasonKind === 'string') {
    text = reason; messageSource = 'string-reason'
  } else {
    text = 'Non-error rejection (' + reasonKind + ')'; messageSource = 'non-error-reason'
  }
  // One extra UTF16 unit preserves a surrogate pair at the byte-prefix boundary.
  // Explicit UTF8 encoding is limited to4097units (at most12291bytes).
  const encoded = Buffer.from(text.slice(0, 4097), 'utf8'), prefix = encoded.subarray(0, 4096)
  return freeze({ encoding: 'base64', prefixBase64: prefix.toString('base64'), prefixBytes: prefix.length,
    sourceCodeUnits: text.length, digestScope: 'retained-prefix',
    sha256: createHash('sha256').update(prefix).digest('hex'),
    truncated: text.length > 4097 || encoded.length > 4096, messageSource, reasonKind,
    stackCaptured: false, codePrefix })
}
