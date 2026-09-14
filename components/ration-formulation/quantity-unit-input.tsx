"use client"

import { Input } from "@/components/ui/input"

export function QuantityUnitInput({
  quantityKg,
  unit,
  onUnitChange,
  onQuantityChangeKg,
}: {
  quantityKg: number
  unit: "kg" | "g"

  onUnitChange: (
    unit: "kg" | "g"
  ) => void

  onQuantityChangeKg: (
    quantityKg: number
  ) => void
}) {
  const safeQuantity =
    Number.isFinite(quantityKg)
      ? Math.max(0, quantityKg)
      : 0

  const displayValue =
    unit === "g"
      ? Math.round(
          safeQuantity * 1000
        )
      : Math.round(
          safeQuantity * 1000
        ) / 1000

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        value={displayValue}
        min="0"
        step={
          unit === "g"
            ? "10"
            : "0.1"
        }
        className="w-24 text-center"
        onChange={(event) => {
          const parsedValue =
            Number.parseFloat(
              event.target.value
            )

          const safeValue =
            Number.isFinite(
              parsedValue
            )
              ? Math.max(
                  0,
                  parsedValue
                )
              : 0

          onQuantityChangeKg(
            unit === "g"
              ? safeValue / 1000
              : safeValue
          )
        }}
      />

      <select
        value={unit}
        onChange={(event) =>
          onUnitChange(
            event.target.value as
              | "kg"
              | "g"
          )
        }
        className="rounded-md border border-gray-300 bg-white px-1.5 py-1.5 text-sm text-gray-700"
      >
        <option value="kg">
          كغ / kg
        </option>

        <option value="g">
          غ / g
        </option>
      </select>
    </div>
  )
}
