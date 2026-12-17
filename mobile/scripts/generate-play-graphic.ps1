$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$outputDirectory = Join-Path (Split-Path $PSScriptRoot -Parent) 'store/google-play'
[System.IO.Directory]::CreateDirectory($outputDirectory) | Out-Null
$bitmap = [System.Drawing.Bitmap]::new(1024, 500, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$background = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, 1024, 500),
    [System.Drawing.ColorTranslator]::FromHtml('#103c38'),
    [System.Drawing.ColorTranslator]::FromHtml('#0f766e'), 15)
$graphics.FillRectangle($background, 0, 0, 1024, 500)
$white = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
$muted = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#c8ebe4'))
$accent = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml('#7dd3c7'), 3)
$accent.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$accent.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$title = [System.Drawing.Font]::new('Segoe UI', 64, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$subtitle = [System.Drawing.Font]::new('Segoe UI', 27, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$graphics.DrawString('System Fitness', $title, $white, 58, 155)
$graphics.DrawString('Dieta, treinos e evolução', $subtitle, $muted, 62, 246)
$graphics.DrawArc($accent, 715, 83, 235, 235, 25, 265)
$graphics.DrawArc($accent, 748, 116, 169, 169, 25, 265)
$graphics.DrawLine($accent, 700, 379, 940, 379)
$graphics.DrawLines($accent, [System.Drawing.Point[]]@(
    [System.Drawing.Point]::new(715, 358),
    [System.Drawing.Point]::new(765, 337),
    [System.Drawing.Point]::new(810, 350),
    [System.Drawing.Point]::new(863, 312),
    [System.Drawing.Point]::new(927, 298)))
$bitmap.Save((Join-Path $outputDirectory 'feature-graphic.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$subtitle.Dispose()
$title.Dispose()
$accent.Dispose()
$muted.Dispose()
$white.Dispose()
$background.Dispose()
$graphics.Dispose()
$bitmap.Dispose()
