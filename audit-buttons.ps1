# Ölü buton denetimi: <button ...> açılış etiketini { } derinliği bilerek tarar.
# Kriterler: disabled olanlar atlanır; type="submit" olanlar atlanır;
# onClick'i olmayanlar veya gövdesi yalnızca stopPropagation / boş olanlar raporlanır.
$root = Join-Path $PSScriptRoot "src"
$files = Get-ChildItem -LiteralPath $root -Recurse -Filter *.tsx
$dead = @()

foreach ($f in $files) {
  $text = Get-Content -LiteralPath $f.FullName -Raw
  $idx = 0
  while (($idx = $text.IndexOf('<button', $idx)) -ge 0) {
    # Etiket başlangıcı: <button sonraki boşluk veya >
    if ($idx + 7 -ge $text.Length) { break }
    $after = $text[$idx + 7]
    if ($after -ne ' ' -and $after -ne "`n" -and $after -ne "`r" -and $after -ne '>') { $idx += 7; continue }

    # { } derinliği bilerek açılış etiketinin kapanış '>'ını bul
    $depth = 0; $j = $idx; $end = -1
    while ($j -lt $text.Length) {
      $c = $text[$j]
      if ($c -eq '{') { $depth++ }
      elseif ($c -eq '}') { $depth-- }
      elseif ($c -eq '>' -and $depth -le 0) { $end = $j; break }
      $j++
    }
    if ($end -lt 0) { break }
    $tag = $text.Substring($idx, $end - $idx + 1)
    $idx = $end + 1

    if ($tag -match 'disabled') { continue }
    if ($tag -match 'type="submit"') { continue }

    $line = ($text.Substring(0, $end) -split "`n").Count
    $rel = $f.FullName.Replace((Get-Location).Path + '\', '')

    $oi = $tag.IndexOf('onClick={')
    if ($oi -lt 0) {
      $dead += "NO_HANDLER $rel L$line"
      continue
    }

    # onClick gövdesini { } derinliği ile çıkar
    $d = 0; $k = $oi + 9; $body = $null
    while ($k -lt $tag.Length) {
      if ($tag[$k] -eq '{') { $d++ }
      elseif ($tag[$k] -eq '}') {
        if ($d -eq 0) { $body = $tag.Substring($oi + 9, $k - ($oi + 9)); break }
        $d--
      }
      $k++
    }
    if ($null -eq $body) { continue }

    $norm = ($body -replace '\s+', ' ').Trim()
    if ($norm -eq '' -or $norm -match '^\(?\w*\)?\s*=>\s*e\.stopPropagation\(\)$' -or $norm -eq '() => {}' -or $norm -eq '() => null') {
      $dead += "NOOP $rel L$line :: $norm"
    }
  }
}

$dead | ForEach-Object { Write-Output $_ }
Write-Host "DEAD_COUNT=$($dead.Count)"
