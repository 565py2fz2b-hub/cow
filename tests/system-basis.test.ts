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
    assert.ok(feed.sourceBasis?.includes("غير موثقة الأساس"), id)
    assert.ok(feed.sourceBasis?.includes("SYSTEM_BASIS"), id)
  }
})

test("SYSTEM_BASIS يصرّح بالهجين وقواعد عدم الخلط", () => {
  const doc = readFileSync("SYSTEM_BASIS.md", "utf8")
  for (const needle of ["1700","1760","k=0.64","CI","NRC","Feedipedia","غير موثقة الأساس","ممنوع الخلط"])
    assert.ok(doc.includes(needle), needle)
  for (const id of IDS) assert.ok(doc.includes(`| ${id} |`), id)
})
