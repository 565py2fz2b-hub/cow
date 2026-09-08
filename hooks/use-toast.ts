"use client"

import { useState, useCallback } from "react"

interface Toast {
  id: string
  title?: string
  description?: string
  type?: "success" | "error" | "info"
}

const toastStore: {
  toasts: Toast[]
  listeners: Set<(toasts: Toast[]) => void>
} = {
  toasts: [],
  listeners: new Set(),
}

function addToast(toast: Omit<Toast, "id">) {
  const id = Math.random().toString(36).substring(2, 9)
  const newToast = { ...toast, id }
  toastStore.toasts = [...toastStore.toasts, newToast]
  toastStore.listeners.forEach((listener) => listener(toastStore.toasts))
  
  setTimeout(() => {
    removeToast(id)
  }, 5000)
  
  return id
}

function removeToast(id: string) {
  toastStore.toasts = toastStore.toasts.filter((t) => t.id !== id)
  toastStore.listeners.forEach((listener) => listener(toastStore.toasts))
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>(toastStore.toasts)

  const subscribe = useCallback((listener: (toasts: Toast[]) => void) => {
    toastStore.listeners.add(listener)
    return () => toastStore.listeners.delete(listener)
  }, [])

  useState(() => {
    return subscribe(setToasts)
  })

  return {
    toasts,
    toast: addToast,
    removeToast,
  }
}

export const toast = addToast
