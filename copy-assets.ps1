# Heraklesbet marka gorsellerini public/heraklesbet altina kuculterek kopyalar
Add-Type -AssemblyName System.Drawing

$src = "C:\Users\user\Desktop\heraklesbet"
$dst = "C:\Users\user\Desktop\pr\backoffice\public\heraklesbet"
New-Item -ItemType Directory -Force -Path $dst | Out-Null

function Convert-Image([string]$inPath, [string]$outPath, [int]$maxW, [bool]$jpeg, [int]$quality) {
  $img = [System.Drawing.Image]::FromFile($inPath)
  try {
    $w = $img.Width
    $h = $img.Height
    if ($w -gt $maxW) {
      $h = [int]($h * $maxW / $w)
      $w = $maxW
    }
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    if ($jpeg) {
      $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
      $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
      $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$quality)
      $bmp.Save($outPath, $enc, $ep)
    } else {
      $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    $bmp.Dispose()
    Write-Output ("OK  {0} -> {1} ({2}x{3})" -f (Split-Path $inPath -Leaf), (Split-Path $outPath -Leaf), $w, $h)
  } finally {
    $img.Dispose()
  }
}

# Logo (PNG, saydam)
Convert-Image "$src\logo1.png" "$dst\logo.png" 480 $false 0

# Slider bannerlari (betcom/* -> slide-N.jpg)
for ($i = 1; $i -le 9; $i++) {
  $p = "$src\betcom\$i.png"
  if (Test-Path $p) { Convert-Image $p "$dst\slide-$i.jpg" 1200 $true 82 }
}

# Promosyon bannerlari (banner/* -> promo-*.jpg)
$map = @{
  "1.png" = "promo-1.jpg"
  "2.png" = "promo-2.jpg"
  "3.png" = "promo-3.jpg"
  "4.png" = "promo-4.jpg"
  "5.png" = "promo-5.jpg"
  "5-1.png" = "promo-5b.jpg"
  "6.png" = "promo-6.jpg"
  "6-1.png" = "promo-6b.jpg"
}
foreach ($k in $map.Keys) {
  $p = "$src\banner\$k"
  if (Test-Path $p) { Convert-Image $p "$dst\$($map[$k])" 900 $true 82 }
}

Write-Output "---"
Get-ChildItem -LiteralPath $dst | ForEach-Object { Write-Output ("{0} | {1:N0} KB" -f $_.Name, ($_.Length/1KB)) }
