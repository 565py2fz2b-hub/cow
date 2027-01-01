import assert from "node:assert/strict"
import { test } from "node:test"
import {
  draftFromRecord,
  emptyHealthDraft,
  followUpState,
  healthDraftError,
  healthTypeLabel,
  recordFromDraft,
  sortedHealthRecords,
} from "@/components/pages/health-tracking"
import type { HealthRecord } from "@/types"

const cows = new Set(["c1"])

test("مسودة الصحة ترفض بقرة أو وصفًا أو تكلفة سالبة، وتقبل السجل كما كُتب", () => {
  const draft = emptyHealthDraft("2026-12-20")
  assert.equal(healthDraftError(draft, cows), "اختر بقرة من القطيع")
  draft.cowId = "missing"
  assert.equal(healthDraftError(draft, cows), "اختر بقرة من القطيع")
  draft.cowId = "c1"
  assert.equal(healthDraftError(draft, cows), "الوصف مطلوب — سجّل ما حدث كما هو")
  draft.description = "  تلقيح FMD  "
  draft.cost = "-1"
  assert.equal(healthDraftError(draft, cows), "التكلفة رقم ≥ 0 أو تُترك فارغة")
  draft.cost = ""
  draft.followUpDate = "20-12-2026"
  assert.equal(healthDraftError(draft, cows), "تاريخ المتابعة غير صالح")
  draft.followUpDate = "2027-01-05"
  assert.equal(healthDraftError(draft, cows), null)

  const record = recordFromDraft(draft, "h1")
  assert.equal(record.description, "تلقيح FMD")
  assert.equal(record.cost, undefined)
  assert.equal(record.followUpDate, "2027-01-05")
  assert.equal(record.type, "checkup")
  assert.deepEqual(draftFromRecord(record).description, "تلقيح FMD")
  assert.equal(healthTypeLabel("treatment"), "علاج / Traitement")
})

test("المتابعة المستحقة خلال اليوم، والقريبة خلال سبعة أيام", () => {
  assert.equal(followUpState(undefined, "2026-12-20"), "none")
  assert.equal(followUpState("2026-12-19", "2026-12-20"), "due")
  assert.equal(followUpState("2026-12-20", "2026-12-20"), "due")
  assert.equal(followUpState("2026-12-27", "2026-12-20"), "soon")
  assert.equal(followUpState("2026-12-28", "2026-12-20"), "later")
})

test("ترتيب الأحداث الأحدث أولًا دون تعديل المصفوفة الأصلية", () => {
  const older: HealthRecord = {
    id: "a",
    cowId: "c1",
    date: "2026-01-01",
    type: "checkup",
    description: "قديم",
  }
  const newer: HealthRecord = {
    id: "b",
    cowId: "c1",
    date: "2026-06-01",
    type: "treatment",
    description: "جديد",
  }
  const input = [older, newer]
  assert.deepEqual(
    sortedHealthRecords(input).map((record) => record.id),
    ["b", "a"]
  )
  assert.equal(input[0].id, "a")
})
