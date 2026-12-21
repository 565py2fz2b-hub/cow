import assert from "node:assert/strict"
import { test } from "node:test"
import { CONSEILS, conseilDuJour } from "@/lib/conseils"

// بطاقة Conseil du jour: 20 نصيحة دوّارة يوميًا مستمدة من
// مقرر Zootechnie à lait الذي رفعه المستخدم، بدل نص FCE الثابت.
test("conseils: exactement 20, tous remplis et uniques", () => {
  assert.equal(CONSEILS.length, 20)
  const titres = new Set(CONSEILS.map((c) => c.titre))
  const textes = new Set(CONSEILS.map((c) => c.texte))
  assert.equal(titres.size, 20)
  assert.equal(textes.size, 20)
  for (const conseil of CONSEILS) {
    assert.ok(conseil.titre.trim().length > 0)
    assert.ok(conseil.texte.trim().length >= 60)
    assert.ok(conseil.theme.trim().length > 0)
    assert.match(conseil.source, /diapositive/)
  }
})

test("conseils: rotation quotidienne, stable dans la journée", () => {
  const matin = conseilDuJour(new Date(2026, 11, 21, 6, 0))
  const soir = conseilDuJour(new Date(2026, 11, 21, 23, 59))
  assert.equal(matin, soir)
  const lendemain = conseilDuJour(new Date(2026, 11, 22, 6, 0))
  assert.notEqual(matin, lendemain)
})

test("conseils: cycle complet de 20 jours sans répétition", () => {
  const vus = new Set<string>()
  for (let jour = 0; jour < 20; jour++) {
    vus.add(conseilDuJour(new Date(2026, 11, 21 + jour)).titre)
  }
  assert.equal(vus.size, 20)
  // le 21e jour recommence le cycle
  assert.equal(
    conseilDuJour(new Date(2026, 11, 41)).titre,
    conseilDuJour(new Date(2026, 11, 21)).titre,
  )
})
