# Convert PDF and DOCX to TXT for BCETD chatbot ingestion
# Forces UTF-8 so Romanian diacritics are preserved

param(
    [string]$SourceDir = "C:\Documente_ULBS",
    [string]$DestDir = "C:\Users\csiml\Desktop\chatbot-bcetd\data\documents"
)

# Force PowerShell to use UTF-8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===== BCETD Document Converter =====" -ForegroundColor Cyan
Write-Host "Source:      $SourceDir"
Write-Host "Destination: $DestDir"
Write-Host "------------------------------------"

if (-not (Test-Path $SourceDir)) {
    Write-Host "ERROR: Source folder does not exist: $SourceDir" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $DestDir)) {
    New-Item -ItemType Directory -Path $DestDir | Out-Null
}

$hasPDFTotext = Get-Command pdftotext -ErrorAction SilentlyContinue
$hasPandoc = Get-Command pandoc -ErrorAction SilentlyContinue

if (-not $hasPDFTotext) {
    Write-Host "WARNING: pdftotext is not installed" -ForegroundColor Yellow
}
if (-not $hasPandoc) {
    Write-Host "WARNING: pandoc is not installed" -ForegroundColor Yellow
}

$totalConverted = 0

# Function that re-encodes files to UTF-8 without BOM
function Convert-ToUTF8NoBOM {
    param([string]$filePath)
    
    if (-not (Test-Path $filePath)) { return }
    
    # Read the content as a byte stream and detect the encoding
    $bytes = [System.IO.File]::ReadAllBytes($filePath)
    
    # Detect and remove the BOM if present
    $hasUTF8BOM = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    
    $text = ""
    if ($hasUTF8BOM) {
        # Skip BOM bytes
        $text = [System.Text.Encoding]::UTF8.GetString($bytes, 3, $bytes.Length - 3)
    } else {
        # Try UTF-8 first
        try {
            $utf8 = New-Object System.Text.UTF8Encoding($false, $true)  # throw on invalid
            $text = $utf8.GetString($bytes)
        } catch {
            # If it is not valid UTF-8, it is probably Windows-1252 (Romanian)
            $text = [System.Text.Encoding]::GetEncoding(1252).GetString($bytes)
        }
    }
    
    # Write as UTF-8 without BOM
    $utf8NoBOM = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($filePath, $text, $utf8NoBOM)
}

# ===== PDF =====
if ($hasPDFTotext) {
    $pdfs = Get-ChildItem -Path $SourceDir -Filter "*.pdf" -Recurse
    Write-Host ""
    Write-Host "Processing $($pdfs.Count) PDF files..." -ForegroundColor Green
    
    foreach ($pdf in $pdfs) {
        $destFile = Join-Path $DestDir ($pdf.BaseName + ".txt")
        Write-Host "  -> $($pdf.Name)"
        
        try {
            & pdftotext -enc UTF-8 -layout $pdf.FullName $destFile 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0 -and (Test-Path $destFile)) {
                # Force UTF-8 without BOM
                Convert-ToUTF8NoBOM -filePath $destFile
                $totalConverted++
                Write-Host "     OK" -ForegroundColor Green
            } else {
                Write-Host "     ERROR" -ForegroundColor Red
            }
        } catch {
            Write-Host "     ERROR: $_" -ForegroundColor Red
        }
    }
}

# ===== DOCX =====
if ($hasPandoc) {
    $docxs = Get-ChildItem -Path $SourceDir -Filter "*.docx" -Recurse
    Write-Host ""
    Write-Host "Processing $($docxs.Count) DOCX files..." -ForegroundColor Green
    
    foreach ($docx in $docxs) {
        $destFile = Join-Path $DestDir ($docx.BaseName + ".txt")
        Write-Host "  -> $($docx.Name)"
        
        try {
            & pandoc $docx.FullName -t plain -o $destFile 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0 -and (Test-Path $destFile)) {
                Convert-ToUTF8NoBOM -filePath $destFile
                $totalConverted++
                Write-Host "     OK" -ForegroundColor Green
            } else {
                Write-Host "     ERROR" -ForegroundColor Red
            }
        } catch {
            Write-Host "     ERROR: $_" -ForegroundColor Red
        }
    }
}

# ===== TXT (copy + reconvert encoding) =====
$txts = Get-ChildItem -Path $SourceDir -Filter "*.txt" -Recurse
if ($txts.Count -gt 0) {
    Write-Host ""
    Write-Host "Copying $($txts.Count) TXT files..." -ForegroundColor Green
    
    foreach ($txt in $txts) {
        $destFile = Join-Path $DestDir $txt.Name
        Write-Host "  -> $($txt.Name)"
        Copy-Item $txt.FullName $destFile -Force
        Convert-ToUTF8NoBOM -filePath $destFile
        $totalConverted++
    }
}

Write-Host ""
Write-Host "===== Summary =====" -ForegroundColor Cyan
Write-Host "Converted successfully: $totalConverted" -ForegroundColor Green

Write-Host ""
Write-Host "Documents in destination:" -ForegroundColor Cyan
Get-ChildItem $DestDir -Filter "*.txt" | Sort-Object Name | ForEach-Object {
    $sizeKB = [math]::Round($_.Length / 1024, 1)
    Write-Host ("  {0,-50} {1,8} KB" -f $_.Name, $sizeKB)
}

Write-Host ""
Write-Host "Check the first 3 lines of the first file:" -ForegroundColor Yellow
$firstFile = Get-ChildItem $DestDir -Filter "*.txt" | Select-Object -First 1
if ($firstFile) {
    Get-Content $firstFile.FullName -Encoding UTF8 | Select-Object -First 3
}