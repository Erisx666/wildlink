import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { build, root } from './build.mjs'

if (process.platform !== 'darwin') throw new Error('The optional desktop app is built on macOS. The HTML companion works on other platforms.')
await build()
const bundle = resolve(root, 'dist/野外来客.app/Contents')
await mkdir(resolve(bundle, 'MacOS'), { recursive: true })
await mkdir(resolve(bundle, 'Resources'), { recursive: true })
await copyFile(resolve(root, 'dist/wildlink-companion.html'), resolve(bundle, 'Resources/wildlink-companion.html'))
await writeFile(resolve(bundle, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>野外来客</string>
<key>CFBundleDisplayName</key><string>野外来客</string>
<key>CFBundleIdentifier</key><string>org.wildlink.companion</string>
<key>CFBundleExecutable</key><string>WildLink</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>`)
const result = spawnSync('swiftc', [resolve(root, 'scripts/macos.swift'), '-O', '-framework', 'AppKit', '-framework', 'WebKit', '-module-cache-path', resolve(root, 'dist/swift-cache'), '-o', resolve(bundle, 'MacOS/WildLink')], { stdio: 'inherit' })
if (result.status !== 0) process.exit(result.status || 1)
const signed = spawnSync('codesign', ['--force', '--deep', '--sign', '-', resolve(bundle, '..')], { stdio: 'inherit' })
if (signed.status !== 0) process.exit(signed.status || 1)
console.log('Built local macOS companion → wildlink/dist/野外来客.app (ad-hoc signed, not notarized)')
