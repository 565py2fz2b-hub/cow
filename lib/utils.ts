import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

import { parseLocalDate } from "@/lib/nutrition/dates"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("fr-DZ", {
    style: "currency",
    currency: "DZD",
    minimumFractionDigits: 0,
  }).format(amount)
}

export function calculateAge(birthDate: string): string {
  const birth = parseLocalDate(birthDate)
  if (!birth) return "—"

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (birth > today) return "—"

  // أشهر مكتملة فعليًا، لا فرق سنوات تقويمية
  let months =
    (today.getFullYear() - birth.getFullYear()) * 12 +
    (today.getMonth() - birth.getMonth())
  if (today.getDate() < birth.getDate()) months -= 1
  months = Math.max(0, months)

  if (months >= 24) {
    const years = Math.floor(months / 12)
    return `${years} ans`
  }
  if (months >= 12) return "1 an"
  return `${months} mois`
}

export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36)
}

export function exportToCSV(data: Record<string, unknown>[], filename: string) {
  if (data.length === 0) return
  
  const headers = Object.keys(data[0])
  const csv = [
    headers.join(","),
    ...data.map(row =>
      headers.map(header => {
        const value = row[header]
        if (value === null || value === undefined) return ""
        const text = String(value)
        // RFC 4180: اقتباس الحقول التي تحتوي فاصلة أو اقتباسًا أو سطرًا جديدًا
        return /[",\n\r]/.test(text)
          ? `"${text.replace(/"/g, '""')}"`
          : text
      }).join(",")
    ),
  ].join("\n")
  
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  link.setAttribute("href", url)
  link.setAttribute("download", filename)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
