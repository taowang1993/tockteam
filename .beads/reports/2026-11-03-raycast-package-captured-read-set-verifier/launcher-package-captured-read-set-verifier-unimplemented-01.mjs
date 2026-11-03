export function createCapturedReadSetVerifier() {
 return function verifyCapturedRow() { throw new Error('Captured read-set verifier is not implemented') }
}
