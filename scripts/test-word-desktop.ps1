param(
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\test-results\word-pdf-validation')
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$output = [System.IO.Path]::GetFullPath($OutputDirectory)
$word = $null
$results = @()
$failed = $false

Push-Location $repo
try {
  $env:Path = 'C:\Program Files\nodejs;' + $env:Path
  $env:WORD_VALIDATION_OUTPUT = $output
  npm test -- tests/fixtures/word-desktop-validation.test.ts
  if ($LASTEXITCODE -ne 0) { throw 'Validation artifact generation failed.' }

  $manifest = Get-Content (Join-Path $output 'manifest.json') -Raw | ConvertFrom-Json
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0

  foreach ($item in $manifest) {
    $document = $null
    try {
      $document = $word.Documents.Open(
        (Join-Path $output ($item.id + '.docx')),
        $false,
        $true
      )
      $document.Repaginate()
      $pages = $document.ComputeStatistics(2)
      $searchStart = 0
      $fontChecks = @()

      foreach ($check in $item.checks) {
        $range = $document.Range($searchStart, $document.Content.End)
        $range.Find.ClearFormatting()
        $found = $range.Find.Execute([string]$check.text)
        $actual = if ($found) { [double]$range.Font.Size } else { $null }
        $pass = $found -and [math]::Abs($actual - [double]$check.expectedSize) -lt 0.01
        if (-not $pass) { $failed = $true }
        $fontChecks += [pscustomobject]@{
          text = $check.text
          expected = [double]$check.expectedSize
          actual = $actual
          pass = $pass
        }
        if ($found) { $searchStart = $range.End }
      }

      $pagePass = $pages -eq [int]$item.expectedPages
      if (-not $pagePass) { $failed = $true }
      $wordPdf = Join-Path $output ($item.id + '-word.pdf')
      $document.ExportAsFixedFormat($wordPdf, 17)
      $results += [pscustomobject]@{
        id = $item.id
        template = $item.name
        expectedPages = [int]$item.expectedPages
        wordPages = $pages
        browserPages = [int]$item.browserPages
        pagePass = $pagePass
        wordPdfCreated = Test-Path $wordPdf
        fontChecks = $fontChecks
      }
    }
    finally {
      if ($document) {
        $document.Close(0)
        [System.Runtime.InteropServices.Marshal]::ReleaseComObject($document) | Out-Null
      }
    }
  }
}
finally {
  if ($word) {
    $word.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
  }
  Remove-Item Env:WORD_VALIDATION_OUTPUT -ErrorAction SilentlyContinue
  Pop-Location
}

$results | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $output 'word-validation-results.json')
$results |
  Select-Object template, expectedPages, wordPages, browserPages, pagePass, wordPdfCreated |
  Format-Table -AutoSize

$fontChecks = @($results.fontChecks)
$fontFailures = @($fontChecks | Where-Object { -not $_.pass })
Write-Output "Font checks: $($fontChecks.Count - $fontFailures.Count) passed, $($fontFailures.Count) failed"

if ($failed) { throw 'Desktop Word validation failed. See word-validation-results.json.' }
