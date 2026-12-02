# Ejecutar desde la raiz del repo finzen:  powershell -ExecutionPolicy Bypass -File .\apply.ps1
# Copia los archivos nuevos y parchea (con anclas ASCII) los existentes. No sube nada al celular.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = (Get-Location).Path
$utf8 = New-Object System.Text.UTF8Encoding($false)

foreach ($f in @(
  'packages\db\src\migrations\009_goals_recurring.ts',
  'packages\core\src\planning.ts', 'packages\core\src\planning.test.ts',
  'apps\mobile\src\services\planning.ts',
  'apps\mobile\app\goals.tsx', 'apps\mobile\app\cashflow.tsx', 'apps\mobile\app\categories.tsx',
  'apps\mobile\app\payoff.tsx', 'apps\mobile\app\recurring.tsx')) {
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent (Join-Path $root $f)) | Out-Null
  Copy-Item (Join-Path $here $f) (Join-Path $root $f) -Force
  Write-Host "copiado $f"
}

function Patch($path, $find, $replace) {
  $p = Join-Path $root $path
  $t = [IO.File]::ReadAllText($p, $utf8)
  if ($t.Contains($replace.Trim())) { Write-Host "ya aplicado: $path"; return }
  if (-not $t.Contains($find)) { throw "No encontre el ancla en $path : $find" }
  [IO.File]::WriteAllText($p, $t.Replace($find, $replace), $utf8)
  Write-Host "parchado $path"
}

# 1) migracion 009
Patch 'packages\db\src\index.ts' "import { MIGRATION_008_REMOVE_WHATSAPP } from './migrations/008_remove_whatsapp';" "import { MIGRATION_008_REMOVE_WHATSAPP } from './migrations/008_remove_whatsapp';`nimport { MIGRATION_009_GOALS_RECURRING } from './migrations/009_goals_recurring';"
Patch 'packages\db\src\index.ts' "{ version: 8, name: 'remove_whatsapp', sql: MIGRATION_008_REMOVE_WHATSAPP }, // <-- NUEVA" "{ version: 8, name: 'remove_whatsapp', sql: MIGRATION_008_REMOVE_WHATSAPP },`n  { version: 9, name: 'goals_recurring', sql: MIGRATION_009_GOALS_RECURRING },"

# 2) export del core
$idx = Join-Path $root 'packages\core\src\index.ts'
$ti = [IO.File]::ReadAllText($idx, $utf8)
if (-not $ti.Contains("./planning")) { [IO.File]::AppendAllText($idx, "`nexport * from './planning';`n", $utf8); Write-Host 'core index: exportado planning' }

# 3) backup de metas
Patch 'apps\mobile\src\services\backup.ts' "'recurring_expenses', 'receivables'," "'recurring_expenses', 'savings_goals', 'receivables',"

# 4) registrar gastos fijos automaticos al abrir Inicio
Patch 'apps\mobile\app\(tabs)\index.tsx' "const nw = await recordSnapshot();" "await applyDueRecurring().catch(() => {});`n    const nw = await recordSnapshot();"
$ix = Join-Path $root 'apps\mobile\app\(tabs)\index.tsx'
$t = [IO.File]::ReadAllText($ix, $utf8)
if (-not $t.Contains('applyDueRecurring }')) {
  [IO.File]::WriteAllText($ix, "import { applyDueRecurring } from '../../src/services/planning';`n" + $t, $utf8)
}
Write-Host "`nListo. Falta: enlazar pantallas en Ajustes (ver APLICAR.md) y correr: npm run typecheck ; npm run test --workspaces"
