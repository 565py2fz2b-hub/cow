// تثبيت «اليوم» لاختبارات قطيع مؤرّخة. الحسابات تقرأ
// new Date() عند التنفيذ، فتقدّم التقويم كان يغيّر أيام الحمل.

function patchedDate(isoDay: string): DateConstructor {
  const fixed = new Date(`${isoDay}T12:00:00`).getTime()
  const RealDate = Date
  return new Proxy(RealDate, {
    construct(target, args, newTarget) {
      return Reflect.construct(
        target,
        args.length === 0 ? [fixed] : args,
        newTarget
      )
    },
    get(target, prop, receiver) {
      if (prop === "now") return () => fixed
      const value = Reflect.get(target, prop, receiver)
      return typeof value === "function" ? value.bind(target) : value
    },
  }) as DateConstructor
}

export function pinToday(isoDay: string): void {
  globalThis.Date = patchedDate(isoDay)
}

export function withPinnedToday(isoDay: string, run: () => void): void {
  const previous = globalThis.Date
  globalThis.Date = patchedDate(isoDay)
  try {
    run()
  } finally {
    globalThis.Date = previous
  }
}
