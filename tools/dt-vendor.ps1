# Vendor DataTables 1.13.11 (BS5 bundle) into third_party/datatables/1.13.11/
$ErrorActionPreference = 'Stop'
$root = 'C:\var\environment\Apache24\htdocs\tl20-git\third_party\datatables\1.13.11'
New-Item -ItemType Directory -Force -Path $root | Out-Null
$base = 'https://cdn.datatables.net/v/bs5/dt-1.13.11/af-2.6.0/b-2.4.2/b-colvis-2.4.2/b-html5-2.4.2/b-print-2.4.2/cr-1.6.2/fc-4.2.2/fh-3.2.4/kt-2.10.0/jszip-3.10.1/r-2.5.0/rg-1.3.1/rr-1.3.2/sc-2.1.0'
$files = @('datatables.min.css','datatables.min.js')
$out = @()
foreach ($f in $files) {
  $dst = Join-Path $root $f
  Invoke-WebRequest -Uri "$base/$f" -OutFile $dst -UseBasicParsing -TimeoutSec 60
  $hash = (Get-FileHash -Algorithm SHA256 -Path $dst).Hash
  $len = (Get-Item $dst).Length
  $out += "$f  $len  bytes  $hash"
  Write-Output "downloaded $f ($len bytes)"
}
# Verify the conditionalPaging plugin is present and theme-neutral
$cp = 'C:\var\environment\Apache24\htdocs\tl20-git\third_party\DataTables.mjhasbach/dataTables.conditionalPaging.js'
if (Test-Path $cp) { $out += "conditionalPaging present: $((Get-Item $cp).Length) bytes" } else { $out += "conditionalPaging MISSING" }
$out | Out-File -FilePath 'C:\var\environment\Apache24\htdocs\tl20-git\tools\dt-vendor.txt' -Encoding utf8
Write-Output 'DONE'
