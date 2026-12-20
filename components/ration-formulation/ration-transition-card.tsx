"use client"

import { AlertTriangle, CalendarRange } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { FeedIngredient, Ration, RationComponent } from "@/types"
import {
  buildRationTransitionPlan,
  rationsDiffer,
} from "@/lib/nutrition/ration-transition"

// خطة الانتقال التدريجي على 10 أيام عند تغيير العليقة
// (مقرر Nutrition animale): الانتقال المفاجئ نحو عليقة
// غنية بالنشا/السكريات يعرّض الكرش للحماض اللبني قبل
// تكيف الميكروفلورا. تُقارن العليقة الحالية بآخر عليقة
// محفوظة؛ بلا سابقة تُعرض خطة إدخال تدريجي للجديدة.
export function RationTransitionCard(props: {
  currentRation: RationComponent[]
  rations: Ration[]
  feedLibrary: FeedIngredient[]
}) {
  const { currentRation, rations, feedLibrary } = props

  if (!currentRation || currentRation.length === 0) {
    return null
  }

  const previousRation =
    Array.isArray(rations) && rations.length > 0
      ? [...rations].sort((a, b) =>
          String(b.createdAt).localeCompare(String(a.createdAt))
        )[0]
      : null
  const oldComponents = previousRation?.components ?? []

  if (
    previousRation &&
    !rationsDiffer(oldComponents, currentRation)
  ) {
    return null
  }

  const plan = buildRationTransitionPlan(
    oldComponents,
    currentRation
  )
  const feedName = (ingredientId: string) =>
    feedLibrary?.find((feed) => feed.id === ingredientId)
      ?.name ?? ingredientId

  return (
    <Card className="border-orange-200 bg-orange-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-orange-900">
          <CalendarRange className="h-5 w-5" />
          الانتقال التدريجي 10 أيام / Transition alimentaire
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-2 rounded-lg border border-orange-200 bg-white p-3 text-sm text-orange-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            لا تنتقل فجأة إلى العليقة الجديدة: التدرج على 10
            أيام يسمح بتكيف ميكروفلورا الكرش ويقي من الحماض
            اللبني (مقرر Nutrition animale).
            {previousRation
              ? ` المقارنة مع آخر عليقة محفوظة: ${previousRation.name}.`
              : " لا عليقة سابقة محفوظة، فهذه خطة إدخال تدريجي للعليقة الجديدة."}
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-orange-50 text-orange-900">
                <th className="p-2 text-start">اليوم</th>
                <th className="p-2 text-start">قديمة %</th>
                <th className="p-2 text-start">جديدة %</th>
                <th className="p-2 text-start">مجموع MS</th>
                <th className="p-2 text-start">الكميات</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((day) => (
                <tr key={day.day} className="border-b last:border-0">
                  <td className="p-2 font-medium">{day.day}</td>
                  <td className="p-2">{day.oldPercent.toFixed(0)}%</td>
                  <td className="p-2">{day.newPercent.toFixed(0)}%</td>
                  <td className="p-2">
                    {day.totalDryMatter.toFixed(2)} kg
                  </td>
                  <td className="p-2">
                    <details>
                      <summary className="cursor-pointer text-orange-800">
                        عرض المكوّنات
                      </summary>
                      <ul className="mt-1 space-y-0.5 text-xs text-gray-700">
                        {day.components
                          .filter(
                            (component) => component.quantity > 0.005
                          )
                          .map((component) => (
                            <li key={component.ingredientId}>
                              {feedName(component.ingredientId)}:{" "}
                              {component.quantity.toFixed(2)} kg MS
                            </li>
                          ))}
                      </ul>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
