"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/**
 * تحليل قيمة محفوظة مع التحقق من شكلها.
 * تُرجع القيمة الأولية عند غياب البيانات أو فساد JSON أو خطأ الشكل،
 * بدل تمرير قيمة تالفة تُسقط الواجهة عند كل تحميل.
 */
export function parseStoredValue<T>(
  raw: string | null,
  initialValue: T,
  validate?: (parsed: unknown) => T | null
): T {
  if (raw === null || raw === "") return initialValue

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return initialValue
  }

  if (!validate) return parsed as T
  return validate(parsed) ?? initialValue
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  validate?: (parsed: unknown) => T | null
) {
  const [storedValue, setStoredValue] = useState<T>(initialValue)
  const [isInitialized, setIsInitialized] = useState(false)
  // مرآة متزامنة: التحديثات الدالية المتتالية في نفس الدورة
  // يجب أن تبني على أحدث قيمة، لا على إغلاق render قديم.
  const valueRef = useRef(storedValue)
  const validateRef = useRef(validate)
  validateRef.current = validate

  useEffect(() => {
    try {
      const item = window.localStorage.getItem(key)
      const value = parseStoredValue(item, initialValue, validateRef.current)
      valueRef.current = value
      setStoredValue(value)
    } catch (error) {
      console.error(`Error loading ${key} from localStorage:`, error)
    } finally {
      setIsInitialized(true)
    }
    // initialValue مقصود كقيمة بدء فقط؛ إعادة التحميل عند تغيّره تمسح تعديلات المستخدم
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // مزامنة بين التبويبات: تبويب آخر كتب نفس المفتاح
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return
      const value = parseStoredValue(
        event.newValue,
        initialValue,
        validateRef.current
      )
      valueRef.current = value
      setStoredValue(value)
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  /**
   * يُرجع true عند نجاح الحفظ في localStorage.
   * عند فشل الحفظ (امتلاء الحصة مثلًا) تبقى القيمة في الذاكرة
   * حتى لا يضيع عمل الجلسة، لكنها لن تنجو من إعادة التحميل.
   */
  const setValue = useCallback(
    (value: T | ((previous: T) => T)): boolean => {
      const valueToStore =
        value instanceof Function ? value(valueRef.current) : value
      valueRef.current = valueToStore
      setStoredValue(valueToStore)

      try {
        window.localStorage.setItem(key, JSON.stringify(valueToStore))
        return true
      } catch (error) {
        console.error(`Error saving ${key} to localStorage:`, error)
        return false
      }
    },
    [key]
  )

  return [storedValue, setValue, isInitialized] as const
}
