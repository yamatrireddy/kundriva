// Rebuilds the offline speech files in src/renderer/public/speech. Run by hand only.
// Usage: node scripts/build-speech.mjs <vosk-browser 0.0.8 folder> <vosk-model-small-en-in-0.4 folder>
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const [pkg, model] = process.argv.slice(2).map((p) => resolve(p))
const out = resolve('src/renderer/public/speech')
mkdirSync(out, { recursive: true })

// The package embeds its worker as base64. As a file it can be served with its own strict policy.
const source = readFileSync(join(pkg, 'dist/vosk.js'), 'utf8')
const from = source.indexOf("createBase64WorkerFactory('") + "createBase64WorkerFactory('".length
const packed = Buffer.from(source.slice(from, source.indexOf("'", from)), 'base64').toString('utf8')
let worker = packed.slice(packed.indexOf('\n', 10) + 1)
const patch = (a, b) => {
  if (worker.split(a).length !== 2) throw new Error(`Expected exactly one: ${a}`)
  worker = worker.replace(a, () => b)
}
// No code is built from text, so the policy can forbid eval.
patch(`return new Function("body","return function "+name+"() {\\n"+'    "use strict";'+"    return body.apply(this, arguments);\\n"+"};\\n")(body)`,
  'return Object.defineProperty(function(){"use strict";return body.apply(this,arguments)},"name",{value:name})')
// Same steps as the generated text above it, written as a closure, as later Emscripten versions do.
patch('var invokerFunction=new_(Function,args1).apply(null,args2);return invokerFunction', `return function(){
if(arguments.length!==argCount-2)throwBindingError("function "+humanName+" called with "+arguments.length+" arguments, expected "+(argCount-2));
var destructors=needsDestructorStack?[]:null,wired=[],i;
if(isClassMethodFunc)wired.push(argTypes[1].toWireType(destructors,this));
for(i=2;i<argCount;++i)wired.push(argTypes[i].toWireType(destructors,arguments[i-2]));
var rv=cppInvokerFunc.apply(null,[cppTargetFunc].concat(wired));
if(needsDestructorStack)runDestructors(destructors);
else for(i=isClassMethodFunc?1:2;i<argCount;++i)if(argTypes[i].destructorFunction!==null)argTypes[i].destructorFunction(wired[i-(isClassMethodFunc?1:2)]);
if(returns)return argTypes[0].fromWireType(rv)}`)
patch('var invokerFunction=new_(Function,params).apply(null,args);return __emval_addMethodCaller(invokerFunction)', `return __emval_addMethodCaller(function(handle,name,destructors,args){
var at=0,values=types.slice(1).map(function(t){var v=t.readValueFromPointer(args+at);at+=t.argPackAdvance;return v});
var rv=handle[name].apply(handle,values);
types.slice(1).forEach(function(t,i){if(t.deleteObject)t.deleteObject(values[i])});
if(!retType.isVoid)return retType.toWireType(destructors,rv)})`)
// The model lives in memory only. The original keeps a second copy in browser storage.
patch('this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);', '')
patch('return this.Vosk.syncFilesystem(true);', 'return undefined;')
patch('return this.Vosk.syncFilesystem(false);', 'return undefined;')
writeFileSync(join(out, 'engine.js'), `/* vosk-browser 0.0.8, Apache-2.0, https://github.com/ccoreilly/vosk-browser. Changed by scripts/build-speech.mjs. */\n${worker}`)

const tmp = mkdtempSync(join(tmpdir(), 'kundriva-speech-'))
cpSync(model, join(tmp, 'model'), { recursive: true })
execFileSync('tar', ['--format=ustar', '-cf', 'model.tar', 'model'], { cwd: tmp })
writeFileSync(join(out, 'model.tar.gz'), gzipSync(readFileSync(join(tmp, 'model.tar')), { level: 9 }))
rmSync(tmp, { recursive: true, force: true })

// Words the model knows, read from its symbol table: length, text and a 64-bit number for each.
const graph = readFileSync(join(model, 'graph/Gr.fst'))
const words = []
for (let p = graph.indexOf(Buffer.from([5, 0, 0, 0, ...Buffer.from('<eps>')])); ;) {
  const n = graph.readInt32LE(p)
  if (n <= 0 || n > 200) break
  const w = graph.toString('utf8', p + 4, p + 4 + n)
  if (w === '</s>') break
  if (/^[a-z][a-z']*$/.test(w)) words.push(w)
  p += 12 + n
}
writeFileSync(join(out, 'words.txt'), words.join('\n'))
for (const f of ['engine.js', 'model.tar.gz', 'words.txt']) console.log(f, (statSync(join(out, f)).size / 1e6).toFixed(1), 'MB')
console.log(words.length, 'words')
