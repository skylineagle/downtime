import { SMTPServer } from 'smtp-server'
import { simpleParser } from 'mailparser'
import { createServer } from 'node:http'

const inbox = []
new SMTPServer({
  disableReverseLookup: true,
  disabledCommands: ['AUTH', 'STARTTLS'],
  onData(stream, session, done) {
    simpleParser(stream).then(message => {
      inbox.push({
        from: message.from?.value[0],
        to: session.envelope.rcptTo.map(r => r.address),
        subject: message.subject,
        text: message.text,
        html: message.html || '',
        attachments: message.attachments.map(a => a.content.toString()),
      })
      done()
    }, done)
  },
}).listen(11025, '127.0.0.1')
createServer((_, response) => response.end(JSON.stringify(inbox))).listen(18025, '127.0.0.1')
