// Fixed display examples for the gallery only. Keep the real formatting controls.
let sequence = 0
const sample = version => '019b300e-e014-' + version + '614-9bdf-29c687a6' + String(++sequence).padStart(4, '0')
export const v4 = () => sample(4)
export const v6 = () => sample(6)
export const v7 = () => sample(7)
