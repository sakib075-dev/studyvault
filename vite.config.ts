import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// Writes sw.js with the list of built files, so that they are all available offline.
const offline = (): Plugin => ({
  name: 'offline', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    const files = ['./', './index.html', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => './' + f)]
    const name = 'sv-' + createHash('sha256').update(files.join()).digest('hex').slice(0, 8)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE='${name}',FILES=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('sv-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return
e.respondWith(r.mode==='navigate'?fetch(r).catch(()=>caches.match('./index.html',{ignoreVary:true})):caches.match(r,{ignoreVary:true}).then(c=>c||fetch(r)))})
` })
  },
})

export default defineConfig({ base: './', plugins: [react(), tailwind(), offline()] })
