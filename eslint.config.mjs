import { dirname } from "path"
import { fileURLToPath } from "url"
import { FlatCompat } from "@eslint/eslintrc"
import unusedImports from "eslint-plugin-unused-imports"

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
})

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      // ملف إعداد Tailwind بصيغة CommonJS؛ قاعدة require لا تنطبق عليه
      "tailwind.config.js",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    plugins: { "unused-imports": unusedImports },
    rules: {
      "unused-imports/no-unused-imports": "error",
      // دين تقني موثّق: props مكوّنات تكوين العليقة ما زالت any
      // (انظر README). تبقى تحذيرًا ظاهرًا حتى تُكتب أنواعها،
      // بدل إخفائها أو تعطيل القاعدة.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
]

export default config
