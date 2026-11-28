# Optimise every photo in assets/images/<folder>/ into assets/images/web/<folder>/
# - converts PNG/JPG to JPEG, max 1600px on the long side, quality 80
# - applies the phone's EXIF rotation, then strips all metadata (incl. GPS)
# - keeps the original JPEG bytes if they are already smaller and metadata-free
# Uses only Windows' built-in .NET (System.Drawing) — nothing to install.
#
# Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File tools\optimize-images.ps1

param(
  [int]$MaxSide = 1600,
  [int]$Quality = 80
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root   = Split-Path -Parent $PSScriptRoot
$src    = Join-Path $root 'assets\images'
$out    = Join-Path $src 'web'
$codec  = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$Quality)

$files = Get-ChildItem -Path $src -Recurse -File -Include *.jpg, *.jpeg, *.png |
  Where-Object { $_.FullName -notlike "$out*" }

foreach ($f in $files) {
  $rel    = $f.FullName.Substring($src.Length + 1)
  $target = Join-Path $out ([IO.Path]::ChangeExtension($rel, '.jpg'))
  New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null

  $img = [System.Drawing.Image]::FromFile($f.FullName)
  try {
    # EXIF orientation (tag 0x0112)
    if ($img.PropertyIdList -contains 0x0112) {
      switch ([int]$img.GetPropertyItem(0x0112).Value[0]) {
        3 { $img.RotateFlip('Rotate180FlipNone') }
        6 { $img.RotateFlip('Rotate90FlipNone') }
        8 { $img.RotateFlip('Rotate270FlipNone') }
      }
    }
    $scale = [Math]::Min(1.0, $MaxSide / [Math]::Max($img.Width, $img.Height))
    $w = [int][Math]::Round($img.Width * $scale)
    $h = [int][Math]::Round($img.Height * $scale)

    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Black)   # flattens PNG transparency
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.PixelOffsetMode   = 'HighQuality'
    $g.SmoothingMode     = 'HighQuality'
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $bmp.Save($target, $codec, $params)        # new bitmap = no metadata copied
    $bmp.Dispose()

    $isJpeg   = $f.Extension -match '^\.jpe?g$'
    $noMeta   = $img.PropertyIdList.Count -eq 0
    $newSize  = (Get-Item $target).Length
    if ($isJpeg -and $scale -eq 1.0 -and $noMeta -and $f.Length -le $newSize) {
      Copy-Item $f.FullName $target -Force     # original is already smaller
      $newSize = $f.Length
    }
    '{0,-32} {1,5}x{2,-5} {3,6:N0} KB -> {4,5:N0} KB' -f $rel, $w, $h, ($f.Length/1KB), ($newSize/1KB)
  } finally {
    $img.Dispose()
  }
}
