import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { build, root } from './build.mjs'

if (process.platform !== 'darwin') throw new Error('The optional desktop app is built on macOS. The HTML companion works on other platforms.')
await build()
const bundle = resolve(root, 'dist/野外来客·微光.app/Contents')
await mkdir(resolve(bundle, 'MacOS'), { recursive: true })
await mkdir(resolve(bundle, 'Resources'), { recursive: true })
await copyFile(resolve(root, 'dist/wildlink-companion.html'), resolve(bundle, 'Resources/wildlink-companion.html'))
await writeFile(resolve(bundle, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>野外来客·微光</string>
<key>CFBundleDisplayName</key><string>野外来客·微光</string>
<key>CFBundleIdentifier</key><string>org.wildlink.lumen</string>
<key>CFBundleExecutable</key><string>WildLinkLumen</string>
<key>CFBundleVersion</key><string>2</string>
<key>CFBundleShortVersionString</key><string>0.2.0</string>
<key>LSUIElement</key><true/>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>`)
const result = spawnSync('swiftc', [resolve(root, 'scripts/macos.swift'), '-O', '-framework', 'AppKit', '-framework', 'WebKit', '-module-cache-path', resolve(root, 'dist/swift-cache'), '-o', resolve(bundle, 'MacOS/WildLinkLumen')], { stdio: 'inherit' })
if (result.status !== 0) process.exit(result.status || 1)
const signed = spawnSync('codesign', ['--force', '--deep', '--sign', '-', resolve(bundle, '..')], { stdio: 'inherit' })
if (signed.status !== 0) process.exit(signed.status || 1)
const archive = spawnSync('ditto', ['-c','-k','--sequesterRsrc','--keepParent',resolve(bundle,'..'),resolve(root,'wildlink-macos.zip')], {stdio:'inherit'})
if (archive.status !== 0) process.exit(archive.status || 1)
await copyFile(resolve(root,'wildlink-macos.zip'),resolve(root,'dist/wildlink-macos.zip'))
console.log('Built transparent desktop presence → wildlink/dist/野外来客·微光.app (ad-hoc signed, not notarized)')
