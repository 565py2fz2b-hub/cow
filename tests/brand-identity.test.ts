import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync, existsSync } from "node:fs"
import { join } from "node:path"

// PR #25: هوية ديناميكية بلا صور public مكسورة.
const root = join(import.meta.dirname, "..")

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8")
}

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`
    if (entry.isDirectory()) walk(rel, acc)
    else if (/\.(tsx?|css)$/.test(entry.name)) acc.push(rel)
  }
  return acc
}

test("لا مراجع لصور public مكسورة في app/components", () => {
  const files = [...walk("app"), ...walk("components")]
  for (const file of files) {
    const src = read(file)
    assert.ok(!src.includes("logo-mark.png"), `${file} يرجع logo-mark.png`)
    assert.ok(!src.includes("favicon-mark.png"), `${file} يرجع favicon-mark.png`)
  }
})

test("أيقونة SVG موجودة داخل app وlayout يشير إليها", () => {
  assert.ok(existsSync(join(root, "app/icon.svg")))
  const icon = read("app/icon.svg")
  assert.match(icon, /<svg/)
  assert.match(read("app/layout.tsx"), /\/icon\.svg/)
})

test("مكوّن الهوية SVG inline ومستعمل في header وsidebar", () => {
  const brand = read("components/brand-logo.tsx")
  assert.match(brand, /<svg/)
  assert.match(brand, /BrandLogo/)
  assert.match(brand, /BrandWordmark/)
  assert.match(read("components/header.tsx"), /brand-logo/)
  assert.match(read("components/sidebar.tsx"), /brand-logo/)
})

test("الحركة تحترم prefers-reduced-motion", () => {
  const css = read("app/globals.css")
  assert.match(css, /prefers-reduced-motion/)
  assert.match(css, /\.brand-tile/)
  assert.match(css, /\.brand-name/)
})
