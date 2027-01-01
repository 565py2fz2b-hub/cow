import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { DEFAULT_FEED_LIBRARY } from "@/data/nutrition/default-feed-library"
import type { FeedIngredient } from "@/types"

// PR #28: توحيد مصادر الأعلاف الـ19 وSYSTEM_BASIS
const IDS = ["f6","f7","c1","c2","c3","c4","c5","c6","c7","c8","c9","c10","c11","c13","m3","m4","m5","m6","s2"]
const library = DEFAULT_FEED_LIBRARY as unknown as FeedIngredient[]

test("الأعلاف الـ19 تحمل وسم مصدر/أساس صريحًا", () => {
  for (const id of IDS) {
    const feed = library.find((f) => f.id === id)
    assert.ok(feed, id)
    assert.ok(feed.sourceBasis?.includes("feedtables"), id)
    assert.ok(feed.sourceBasis?.includes("INRA 2007") || feed.sourceBasis?.includes("صفر بنيوي"), id)
    assert.ok(feed.sourceBasis?.includes("SYSTEM_BASIS"), id)
  }
})

test("قيم PDIE/UFL المصححة تطابق INRA 2007 feedtables", () => {
  // f7 مستثنى: UFL/PDIE من كتيب الخشنات لا من عمود feedtables On DM
  const expected: Record<string, [number, number]> = {
    f6: [0.76, 110], c1: [1.26, 95], c2: [1.09, 100], c3: [1.18, 104],
    c4: [0.97, 74], c5: [1.18, 264], c6: [0.95, 156], c7: [0.69, 109], c8: [0.94, 200],
    c9: [0.9, 91], c10: [1, 108], c11: [0.85, 62], c13: [1.57, 77],
  }
  for (const [id, [ufl, pdie]] of Object.entries(expected)) {
    const feed = library.find((f) => f.id === id)
    assert.equal(feed?.ufl, ufl, `${id} ufl`)
    assert.equal(feed?.digestibleProtein, pdie, `${id} pdie`)
  }
  const straw = library.find((f) => f.id === "f7")
  assert.equal(straw?.ufl, 0.42)
  assert.equal(straw?.digestibleProtein, 44)
  assert.match(straw?.sourceBasis ?? "", /0\.49/)
  assert.match(straw?.sourceBasis ?? "", /51/)
})

test("SYSTEM_BASIS يصرّح بالهجين وقواعد عدم الخلط", () => {
  const doc = readFileSync("SYSTEM_BASIS.md", "utf8")
  for (const needle of ["1700","1760","k=0.64","CI","NRC","Feedipedia","غير موثقة الأساس","ممنوع الخلط"])
    assert.ok(doc.includes(needle), needle)
  for (const id of IDS) assert.ok(doc.includes(`| ${id} |`), id)
})
