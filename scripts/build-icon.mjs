// Draws the application icon and writes build/icon.png and build/icon.ico.
// Usage: npx electron scripts/build-icon.mjs
import { writeFileSync } from 'node:fs'
import { app, BrowserWindow } from 'electron'

/** The assistant's core as a sun, with one graha on its orbit, on a glass tile with two cut corners. Small sizes leave out the fine lines. */
function svg(size) {
  const small = size <= 48
  const tile = 'M116 14H498V396L396 498H14V116Z'
  const orbit = (d, o) => `<path d="${d}" transform="rotate(-28 256 256)" fill="none" stroke="#ffb066" stroke-width="${small ? 24 : 10}" stroke-linecap="round" opacity="${o}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f3f63"/><stop offset=".5" stop-color="#071a30"/><stop offset="1" stop-color="#1d1040"/></linearGradient>
      <radialGradient id="halo"><stop offset="0" stop-color="#4fd6ff" stop-opacity=".6"/><stop offset="1" stop-color="#4fd6ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="core"><stop offset="0" stop-color="#f2fdff"/><stop offset=".45" stop-color="#8be6ff"/><stop offset="1" stop-color="#2fb8ea"/></radialGradient>
      <radialGradient id="graha" cx=".35" cy=".35"><stop offset="0" stop-color="#ffd9a8"/><stop offset=".5" stop-color="#ff8a4c"/><stop offset="1" stop-color="#c9401a"/></radialGradient>
    </defs>
    <path d="${tile}" fill="url(#bg)" stroke="#4fd6ff" stroke-width="${small ? 22 : 10}" stroke-linejoin="round"/>
    <circle cx="256" cy="256" r="215" fill="url(#halo)"/>
    ${small ? '' : `<g fill="none" stroke="#4fd6ff">
      <path d="M256 66L446 256L256 446L66 256Z" stroke-width="5" opacity=".45"/>
      <circle cx="256" cy="256" r="172" stroke-width="12" stroke-dasharray="3 15" opacity=".6"/>
      <path d="M150 14H232" stroke="#ff7a45" stroke-width="14"/>
      <circle cx="256" cy="256" r="88" stroke-width="7" stroke-dasharray="104 34.2"/>
    </g>`}
    ${orbit('M66 256A190 74 0 0 1 446 256', small ? 0.55 : 0.5)}
    <circle cx="256" cy="256" r="${small ? 130 : 128}" fill="none" stroke="#4fd6ff" stroke-width="${small ? 34 : 22}" stroke-dasharray="${small ? 'none' : '160 41.06'}" transform="rotate(20 256 256)"/>
    <circle cx="256" cy="256" r="${small ? 70 : 56}" fill="url(#core)"/>
    ${orbit('M66 256A190 74 0 0 0 446 256', 1)}
    <circle cx="410" cy="174" r="${small ? 52 : 36}" fill="url(#graha)"/>
  </svg>`
}

/** An icon file with PNG pictures inside. */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let at = head.length
  images.forEach(({ size, png }, i) => {
    const e = 6 + i * 16
    head.writeUInt8(size % 256, e); head.writeUInt8(size % 256, e + 1)
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(at, e + 12)
    at += png.length
  })
  return Buffer.concat([head, ...images.map((i) => i.png)])
}

// Electron becomes ready only after this file has loaded, so nothing may wait for it at the top level.
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false })
  await win.loadURL('data:text/html,<title>icon</title>')
  const draw = async (size) => {
    const source = `data:image/svg+xml;base64,${Buffer.from(svg(size)).toString('base64')}`
    const url = await win.webContents.executeJavaScript(`(async () => { const i = new Image(); i.src = ${JSON.stringify(source)}; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = ${size}; c.getContext('2d').drawImage(i, 0, 0, ${size}, ${size}); return c.toDataURL('image/png') })()`)
    return { size, png: Buffer.from(url.split(',')[1], 'base64') }
  }
  const images = []
  for (const size of [16, 20, 24, 32, 40, 48, 64, 128, 256]) images.push(await draw(size))
  writeFileSync('build/icon.ico', ico(images))
  writeFileSync('build/icon.png', (await draw(512)).png)
  if (process.env.ICON_PREVIEW) for (const i of images) writeFileSync(`${process.env.ICON_PREVIEW}/icon-${i.size}.png`, i.png)
  app.quit()
}).catch((e) => { console.error(e); app.exit(1) })
