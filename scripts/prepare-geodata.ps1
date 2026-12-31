$ErrorActionPreference = 'Stop'
$atlasProject = Split-Path -Parent $PSScriptRoot
$atlasSource = Join-Path $atlasProject 'public/data/source'
New-Item -ItemType Directory -Force -Path $atlasSource | Out-Null
Invoke-WebRequest -Uri 'https://download.geonames.org/export/dump/cities15000.zip' -OutFile (Join-Path $atlasSource 'cities15000.zip')
Invoke-WebRequest -Uri 'https://download.geonames.org/export/dump/countryInfo.txt' -OutFile (Join-Path $atlasSource 'countryInfo.txt')
Invoke-WebRequest -Uri 'https://download.geonames.org/export/dump/admin1CodesASCII.txt' -OutFile (Join-Path $atlasSource 'admin1CodesASCII.txt')
Expand-Archive -LiteralPath (Join-Path $atlasSource 'cities15000.zip') -DestinationPath $atlasSource -Force
node (Join-Path $PSScriptRoot 'prepare-geodata.mjs')
