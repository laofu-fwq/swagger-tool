/**
 * 由 build/icon.svg 生成应用图标产物：
 *   build/icon.ico    多尺寸图标，electron-builder 打包 exe / 安装包时使用
 *   electron/icon.png  256px，BrowserWindow 运行时使用（electron/ 会被打进包里）
 *   public/favicon.svg 网页 favicon
 *
 * 环境里没有 ImageMagick（注意 Windows 自带的 convert.exe 是磁盘格式转换工具，不是它），
 * 所以用 Electron 渲染 SVG 再自行封装 ICO。
 *
 * 用法： npx electron scripts/generate-icon.cjs
 */
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const SRC = path.join(ROOT, 'build', 'icon.svg')
const SIZES = [16, 24, 32, 48, 64, 128, 256]
const PAD = 10

/**
 * 封装 ICO：6 字节文件头 + 每张图 16 字节目录项 + 各图 PNG 数据。
 * 宽高字段是单字节，256 要写成 0。
 */
function packIco(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)              // reserved
  header.writeUInt16LE(1, 2)              // type: 1 = icon
  header.writeUInt16LE(images.length, 4)

  const dir = Buffer.alloc(16 * images.length)
  let offset = 6 + 16 * images.length
  images.forEach((img, i) => {
    const e = dir.subarray(i * 16, i * 16 + 16)
    e.writeUInt8(img.size >= 256 ? 0 : img.size, 0)  // width，0 表示 256
    e.writeUInt8(img.size >= 256 ? 0 : img.size, 1)  // height
    e.writeUInt8(0, 2)                                // 调色板数
    e.writeUInt8(0, 3)                                // reserved
    e.writeUInt16LE(1, 4)                             // color planes
    e.writeUInt16LE(32, 6)                            // 位深
    e.writeUInt32LE(img.png.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += img.png.length
  })

  return Buffer.concat([header, dir, ...images.map((i) => i.png)])
}

/** 读 PNG 的 IHDR 校验实际像素尺寸，避免 HiDPI 下悄悄产出 2x 图 */
function pngSize(buf) {
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
}

app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const svg = fs.readFileSync(SRC, 'utf8')

  // 各尺寸纵向排开，位置已知，逐个截取
  const layout = []
  let y = PAD
  for (const s of SIZES) {
    layout.push({ size: s, x: PAD, y })
    y += s + PAD
  }

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;background:transparent}
    .i{position:absolute}
    .i svg{display:block;width:100%;height:100%}
  </style></head><body>${layout
    .map((l) => `<div class="i" style="left:${l.x}px;top:${l.y}px;width:${l.size}px;height:${l.size}px">${svg}</div>`)
    .join('')}</body></html>`

  const win = new BrowserWindow({
    show: false,
    width: 256 + PAD * 2 + 40,
    height: y + 40,
    transparent: true,
    frame: false,
    webPreferences: { offscreen: false },
  })
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  await new Promise((r) => setTimeout(r, 800))

  const images = []
  for (const l of layout) {
    let img = await win.webContents.capturePage({ x: l.x, y: l.y, width: l.size, height: l.size })
    // HiDPI 下截图是设备像素，统一缩到目标尺寸（从 2x 降采样反而更平滑）
    img = img.resize({ width: l.size, height: l.size, quality: 'best' })
    const png = img.toPNG()
    const got = pngSize(png)
    if (got.w !== l.size || got.h !== l.size) {
      throw new Error(`尺寸不符: 期望 ${l.size}x${l.size}，实际 ${got.w}x${got.h}`)
    }
    images.push({ size: l.size, png })
  }

  fs.writeFileSync(path.join(ROOT, 'build', 'icon.ico'), packIco(images))
  fs.writeFileSync(path.join(ROOT, 'electron', 'icon.png'), images.at(-1).png)
  fs.copyFileSync(SRC, path.join(ROOT, 'public', 'favicon.svg'))

  console.log('已生成:')
  console.log('  build/icon.ico     ', images.map((i) => i.size).join('/'), 'px')
  console.log('  electron/icon.png   256px')
  console.log('  public/favicon.svg')
  app.exit(0)
})
