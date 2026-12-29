#!/usr/bin/env node
// Architecture ratchet: concentration points stay small and the pure core stays framework-free.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Size budgets for concentration points. A refactor may lower a limit;
// a new feature must extract a cohesive module instead of raising a budget.
const lineBudgets = {
  'src/core/workbook.ts': 420,
  'src/core/importing.ts': 230,
  'src/core/merge.ts': 250,
  'src/core/analytics.ts': 250,
  'src/core/expenses.ts': 220,
  'src/core/dates.ts': 260,
  'src/adapters/xlsx/workbook.ts': 330,
  'src/adapters/xlsx/sheets.ts': 320,
  'src/adapters/sync/runSync.ts': 260,
  'src/adapters/drive/googleAuth.ts': 280,
  'src/adapters/drive/googleDrive.ts': 220,
  'src/state/store.ts': 640,
  'src/ui/App.tsx': 240,
  'src/ui/components/ExpenseSheet.tsx': 560,
  'src/ui/components/ImportDialog.tsx': 480,
  'src/ui/components/Charts.tsx': 260,
  'src/ui/screens/HomeScreen.tsx': 240,
  'src/ui/screens/ExpensesScreen.tsx': 220,
  'src/ui/screens/AnalysisScreen.tsx': 300,
  'src/ui/screens/SettingsScreen.tsx': 520,
  'src/ui/styles/components.css': 1160,
  'src/ui/styles/bits.css': 240,
  'src/ui/styles/screens.css': 1330
}

const failures = []
for (const [filePath, maximum] of Object.entries(lineBudgets)) {
  let text
  try {
    text = readFileSync(join(root, filePath), 'utf8')
  } catch {
    failures.push(`${filePath}: missing from the ratchet (remove it from lineBudgets or restore the file)`)
    continue
  }
  const lines = text.split(/\r?\n/).length - 1
  if (lines > maximum) failures.push(`${filePath}: ${lines} lines (budget ${maximum})`)
}

// The core is pure: no React, no DOM, no storage, no network, no UI imports.
function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (full.endsWith('.ts')) out.push(full)
  }
  return out
}

const forbidden = [/from ['"]react/, /from ['"]react-dom/, /from ['"]dexie/, /from ['"]exceljs/, /from ['"]motion/, /from ['"]lucide-react/, /from ['"]zustand/, /import\.meta\.env/, /document\./, /window\./, /\bfetch\(/]
const coreDir = join(root, 'src/core')
for (const file of walk(coreDir)) {
  const text = readFileSync(file, 'utf8')
  for (const pattern of forbidden) {
    if (pattern.test(text)) failures.push(`${relative(root, file)}: pure core must not use ${pattern}`)
  }
}

if (failures.length > 0) {
  console.error('Architecture checks failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  console.error('Extract a cohesive module instead of increasing the budget.')
  process.exitCode = 1
} else {
  console.log(`Architecture checks passed for ${Object.keys(lineBudgets).length} budgeted files and a pure core.`)
}
