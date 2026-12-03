import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { root } from './build.mjs'

if (process.platform !== 'darwin') throw new Error('Use the web companion on this platform.')
const app = spawn(resolve(root,'dist/野外来客·微光.app/Contents/MacOS/WildLinkLumen'), process.argv.slice(2), { stdio:'inherit' })
app.on('error', (error) => { console.error(error.message);process.exitCode=1 })
app.on('exit', (code) => { process.exitCode=code || 0 })
