"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Brain, CheckCircle, ChevronDown, ChevronUp, Download, Info, Plus, Save, Sparkles, Trash2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { QuantityUnitInput } from "./quantity-unit-input"

export function SaveRationCard(props: any) {
  const { currentRation, rationName, setRationName, handleSaveRation, targetIsMixed } = props

  return (
    <>
      {currentRation.length > 0 && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="flex flex-col gap-4 p-4 md:flex-row">
                <Input
                  value={rationName}
                  onChange={(event) =>
                    setRationName(
                      event.target.value
                    )
                  }
                  placeholder="اسم العليقة / Nom de la ration"
                  className="flex-1 bg-white"
                />

                <Button
                  onClick={
                    handleSaveRation
                  }
                  disabled={
                    !rationName.trim() ||
                    targetIsMixed
                  }
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Save className="mr-2 h-4 w-4" />

                  حفظ العليقة
                </Button>
              </CardContent>
            </Card>
      )}
    </>
  )
}
