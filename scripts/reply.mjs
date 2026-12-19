// Answer the newest approval email in the dev mailbox, the way an outside approver's mail
// program would: make reply TEXT="Yes, go ahead"   [FROM=someone@example.com]
// FROM picks whose request to answer. The app shows the reply to admins within a minute.
import { spawnSync } from 'node:child_process'
import { isRunning, readEnvironment } from './dev/environment'

const text = process.env.TEXT || 'Yes, that works for us.'
const environment = readEnvironment()
if (!environment || !isRunning(environment)) {
  console.error('No dev environment is running for this checkout. Start it with "make dev".')
  process.exit(1)
}
const { ports } = environment
const api = `http://127.0.0.1:${ports.mailbox}/api/v1`
const get = async (path) => {
  const r = await fetch(api + path)
  if (!r.ok) throw new Error(`Mailpit answered ${r.status} for ${path}`)
  return r.json()
}

const { messages } = await get('/messages?limit=200')
let mail
for (const m of messages) {
  if (process.env.FROM && m.To[0]?.Address.toLowerCase() !== process.env.FROM.toLowerCase()) continue
  const full = await get(`/message/${m.ID}`)
  if (full.HTML.includes('/approve/')) { mail = full; break }
}
if (!mail) {
  console.error(`No approval email${process.env.FROM ? ` to ${process.env.FROM}` : ''} in Mailpit. Publish a downtime with an approver first.`)
  process.exit(1)
}

const from = mail.To[0].Address
const to = (mail.ReplyTo[0] ?? mail.From).Address
const b64 = (s) => Buffer.from(s).toString('base64')
const quoted = mail.Text.split('\n').map((l) => `> ${l}`).join('\n')
const raw = [
  `From: ${from}`, `To: ${to}`, `Subject: =?utf-8?B?${b64(`Re: ${mail.Subject}`)}?=`, `Date: ${new Date().toUTCString()}`,
  `Message-ID: <${Date.now()}@dev-reply>`, `In-Reply-To: <${mail.MessageID}>`, `References: <${mail.MessageID}>`,
  'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '',
  b64(`${text}\n\nOn ${new Date(mail.Date).toDateString()}, Downtime <${to}> wrote:\n${quoted}\n`).replace(/.{76}/g, '$&\r\n'), '',
].join('\r\n')
const sent = spawnSync('curl', ['-sS', `smtp://127.0.0.1:${ports.replySmtp}`, '--mail-from', from, '--mail-rcpt', to, '--upload-file', '-'], { input: raw })
if (sent.status) {
  console.error(`Could not deliver the reply: ${sent.stderr}`)
  process.exit(1)
}
console.log(`${from} replied to "${mail.Subject}": ${text}`)
