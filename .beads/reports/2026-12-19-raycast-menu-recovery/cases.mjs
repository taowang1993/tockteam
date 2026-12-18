import assert from 'node:assert/strict'

export const actions = ['edit','launch','disable','retire','close','replace','adopt','retry']

// Eight blocks. Each block covers every action at every pause. Each pass shifts
// the affected slot so the full run exercises every button in the group.
export function scenarios() {
  const rows = []
  for (let pass = 0; pass < 8; pass++) {
    for (let round = 0; round < 8; round++) {
      for (let k = 0; k < 8; k++) {
        const group = (round + 3*k + pass) % 8
        const slot = (pass + group + 5*k) % 8
        const order = (pass + group + k) % 2 ? [0,1] : [1,0]
        for (const delay of order) {
          if (group === 0 && !delay) continue // The shipping schedule draws its first group immediately.
          rows.push({ action: actions[k], delay, index: group*8 + slot })
        }
      }
    }
  }
  return rows
}

export const all = Array.from({ length:64 }, (_,i) => i)
export const neighbor = i => i % 8 === 7 ? i - 7 : i + 1

// Predict visible titles, ownership and completion independently of the controller.
export function expected({ action, index, delay }) {
  assert.ok(actions.includes(action) && [0,1].includes(delay))
  assert.ok(Number.isInteger(index) && index >= (delay ? 0 : 8) && index < all.length)
  const prefix = all.slice(0,index - index%8)
  const cancelled = { restored:false, updates:prefix, surviving:[] }
  switch (action) {
    case 'edit': {
      const surviving = all.filter(i => i !== neighbor(index))
      const updates = surviving.map(i => i === index ? 'Edited ' + i : i)
      return { restored:true, updates, surviving }
    }
    case 'replace':
      return { restored:false, updates:prefix.concat(all), surviving:all.map(i => i+64) }
    case 'adopt':
      return { restored:false, updates:[...prefix, 'Live ' + index], surviving:[index] }
    case 'retry':
      return { restored:'retry', updates:prefix, surviving:[index] }
    default:
      return cancelled
  }
}

export function check(task, observed) {
  assert.deepEqual(observed, expected(task))
}
