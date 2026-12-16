# Copia los datos de juego compartidos (../design-data) a Content/Data.
# Ejecuta esto cada vez que cambies un JSON de /design-data.
$src = Join-Path $PSScriptRoot "..\design-data"
$dst = Join-Path $PSScriptRoot "Content\Data"
New-Item -ItemType Directory -Force $dst | Out-Null
Copy-Item "$src\*.json" $dst -Force
Write-Host "Datos sincronizados en $dst"
