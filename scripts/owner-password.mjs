import { randomBytes, scryptSync } from 'node:crypto'
import readline from 'node:readline'
// Do not put a password in a command argument, shell history, or an env file here.
if (!process.stdin.isTTY) throw new Error('Run interactively in a terminal.')
process.stdout.write('New owner password (at least 16 characters; input hidden): ')
readline.emitKeypressEvents(process.stdin)
process.stdin.setRawMode(true)
let password = ''
process.stdin.on('keypress', (value, key) => {
  if (key.ctrl && key.name === 'c') process.exit(1)
  if (key.name === 'return') {
    process.stdin.setRawMode(false)
    if (password.length < 16) { console.error('\nPassword too short.'); process.exit(1) }
    const salt = randomBytes(16).toString('hex')
    console.log(`\nOWNER_PASSWORD_HASH=${salt}:${scryptSync(password, salt, 64).toString('hex')}`)
    console.log(`SESSION_SECRET=${randomBytes(48).toString('base64url')}`)
    process.exit(0)
  }
  if (key.name === 'backspace') password = password.slice(0, -1)
  else if (value && !key.ctrl) password += value
})
