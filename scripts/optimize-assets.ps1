$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assetRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../assets/images'))
function Save-ResizedImage([string]$Source, [string]$Destination, [int]$Width, [bool]$Jpeg) {
  $sourceImage = [Drawing.Image]::FromFile($Source)
  $height = [int][Math]::Round($sourceImage.Height * $Width / $sourceImage.Width)
  $bitmap = New-Object Drawing.Bitmap($Width, $height)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.CompositingQuality = [Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.DrawImage($sourceImage, 0, 0, $Width, $height)
  $graphics.Dispose()
  $sourceImage.Dispose()
  if ($Jpeg) {
    $codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $parameters = New-Object Drawing.Imaging.EncoderParameters(1)
    $parameters.Param[0] = New-Object Drawing.Imaging.EncoderParameter([Drawing.Imaging.Encoder]::Quality, [long]88)
    $bitmap.Save($Destination, $codec, $parameters)
    $parameters.Dispose()
  } else { $bitmap.Save($Destination, [Drawing.Imaging.ImageFormat]::Png) }
  $bitmap.Dispose()
}
Save-ResizedImage (Join-Path $assetRoot 'founder.png') (Join-Path $assetRoot 'founder.png') 720 $false
Save-ResizedImage (Join-Path $assetRoot 'workspace.png') (Join-Path $assetRoot 'workspace.jpg') 1000 $true
Save-ResizedImage (Join-Path $assetRoot 'stackova-icon.png') (Join-Path $assetRoot 'stackova-icon.png') 192 $false
$faviconSource = [Drawing.Image]::FromFile((Join-Path $assetRoot 'stackova-icon.png'))
$faviconBitmap = New-Object Drawing.Bitmap($faviconSource, 32, 32)
$faviconIcon = [Drawing.Icon]::FromHandle($faviconBitmap.GetHicon())
$stream = [IO.File]::Create([IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../favicon.ico')))
$faviconIcon.Save($stream)
$stream.Dispose(); $faviconIcon.Dispose(); $faviconBitmap.Dispose(); $faviconSource.Dispose()
Write-Output 'Optimized portrait, workspace, brand icon and favicon.'
