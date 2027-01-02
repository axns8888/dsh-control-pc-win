# Self-contained, idempotent caller-side patch for shared-window viewport handoff.
# Works across DevFlow skill baseline versions: structural match for viewport.cjs,
# additive marker section for SKILL.md. Never overwrites unknown content.
[CmdletBinding()]
param([string]$SkillsRoot = (Join-Path $env:USERPROFILE '.agents\skills'))
$ErrorActionPreference = 'Stop'
$verifyB64 = 'J3VzZSBzdHJpY3QnOwovLyBSZWFkLW9ubHkgdmlld3BvcnQgdmVyaWZpY2F0aW9uIGZvciBicm93c2VyIHRhc2tzLgovLyBUYXJnZXQgQ1NTIHZpZXdwb3J0IHNpemluZyBpcyBvd25lZCBzb2xlbHkgYnkgdGhlIGluc3RhbGxlZCBkc2gtY29udHJvbC13aW5kb3dzCi8vIHBsdWdpbiAoZGVmYXVsdCBvcGVuIHNpemUgLyBwZXItY2FsbCBleHBsaWNpdCB2aWV3cG9ydCkuIERldmZsb3cgbmV2ZXIgc3RvcmVzLAovLyBkaXNwYXRjaGVzIG9yIGNhbGlicmF0ZXMgdmlld3BvcnQgc2l6ZXM7IGl0IG9ubHkgdmVyaWZpZXMgdGhlIHBsdWdpbidzIHJldHVybmVkCi8vIG1lYXN1cmVtZW50IGFuZCByZXBvcnRzIG1pc21hdGNoZXMgZXhwbGljaXRseS4KZnVuY3Rpb24gdmVyaWZ5UmVzdWx0KHJlc3VsdCkgewogIGNvbnN0IGRhdGEgPSByZXN1bHQ/Lm1ldGEgJiYgdHlwZW9mIHJlc3VsdC5tZXRhID09PSAnb2JqZWN0JyA/IHJlc3VsdC5tZXRhIDogcmVzdWx0OwogIGNvbnN0IGZhaWwgPSByZWFzb24gPT4gKHsgdmVyaWZpZWQ6IGZhbHNlLCByZWFzb24sIG9ic2VydmVkOiBkYXRhPy52aWV3cG9ydCA/PyBudWxsLCBvcGVuZWQ6IGRhdGE/Lm9wZW5lZD8uaWQgPz8gbnVsbCB9KTsKICBpZiAoIWRhdGEgfHwgdHlwZW9mIGRhdGEgIT09ICdvYmplY3QnKSByZXR1cm4gZmFpbCgnVklFV1BPUlRfVkVSSUZZX0ZBSUxFRDog57y65bCR5paw5bu65qCH562+55qE6L+U5Zue57uT5p6cJyk7CiAgaWYgKGRhdGEub2sgPT09IGZhbHNlIHx8IHJlc3VsdD8uaXNFcnJvciA9PT0gdHJ1ZSkgcmV0dXJuIGZhaWwoYFZJRVdQT1JUX1ZFUklGWV9GQUlMRUQ6IOaWsOW7uuagh+etvuWksei0pe+8miR7ZGF0YT8udmlld3BvcnQ/LnJlYXNvbiB8fCBkYXRhLnZlcmlmaWNhdGlvbk5vdGUgfHwgJ+acquefpeWOn+WboCd9YCk7CiAgY29uc3Qgb3BlbmVkSWQgPSBkYXRhLm9wZW5lZD8uaWQgPz8gZGF0YS50YWI/LmlkID8/IG51bGw7CiAgaWYgKCFvcGVuZWRJZCkgcmV0dXJuIGZhaWwoJ1ZJRVdQT1JUX1ZFUklGWV9GQUlMRUQ6IOi/lOWbnue7k+aenOe8uuWwkSBvcGVuZWQuaWTvvIzml6Dms5XkuqTmjqXlkI7nu63kuJrliqHmk43kvZwnKTsKICBjb25zdCB2cCA9IGRhdGEudmlld3BvcnQ7CiAgaWYgKCF2cCkgcmV0dXJuIGZhaWwoJ1ZJRVdQT1JUX1ZFUklGWV9GQUlMRUQ6IOaPkuS7tuacqui/lOWbnuinhuWPo+e7k+aenCcpOwogIC8vIEEgc2hhcmVkIHVzZXIgd2luZG93IGlzIGRlbGliZXJhdGVseSBsZWZ0IGF0IGl0cyBvcmlnaW5hbCBzaXplLiBUaGlzIGlzIGEKICAvLyB2YWxpZCByZWFkLW9ubHkgaGFuZG9mZiwgbm90IGEgZmFpbGVkIHZpZXdwb3J0OyBpc29sYXRlZCB3aW5kb3dzIG11c3Qgc3RpbGwKICAvLyBzYXRpc2Z5IHRoZSBzdHJpY3QgYXBwbGllZF92ZXJpZmllZCBjb250cmFjdCBiZWxvdy4KICBpZiAodnAuc3RhdHVzID09PSAnc2hhcmVkX3dpbmRvd19wcmVzZXJ2ZWQnICYmIHZwLmFwcGxpZWQgPT09IGZhbHNlICYmIHZwLndpbmRvd1R5cGUgPT09ICdzaGFyZWQnKSB7CiAgICByZXR1cm4geyB2ZXJpZmllZDogdHJ1ZSwgc2hhcmVkV2luZG93UHJlc2VydmVkOiB0cnVlLCBvcGVuZWQ6IG9wZW5lZElkLCBvYnNlcnZlZDogdnAgfTsKICB9CiAgaWYgKHZwLnN0YXR1cyAhPT0gJ2FwcGxpZWRfdmVyaWZpZWQnKSByZXR1cm4gZmFpbChgVklFV1BPUlRfVkVSSUZZX0ZBSUxFRDog5o+S5Lu25pyq5bqU55So5bm26aqM6K+B55uu5qCHIENTUyDop4blj6PvvIhzdGF0dXM9JHt2cC5zdGF0dXMgfHwgJ2Fic2VudCd977yJYCk7CiAgY29uc3QgcmVxdWVzdCA9IHZwLnJlcXVlc3RlZDsKICBpZiAoIXJlcXVlc3QgfHwgIU51bWJlci5pc0ludGVnZXIocmVxdWVzdC53aWR0aCkgfHwgIU51bWJlci5pc0ludGVnZXIocmVxdWVzdC5oZWlnaHQpKQogICAgcmV0dXJuIGZhaWwoJ1ZJRVdQT1JUX1ZFUklGWV9GQUlMRUQ6IOi/lOWbnue7k+aenOe8uuWwkeacieaViOeahOebruaghyBDU1Mg6KeG5Y+jJyk7CiAgZm9yIChjb25zdCBbbGFiZWwsIGFjdHVhbF0gb2YgW1snY3JlYXRlZCcsIHZwLmNyZWF0ZWRdLCBbJ2FjdHVhbCcsIHZwLmFjdHVhbF0sIFsnZmluYWwnLCB2cC5maW5hbF1dKSB7CiAgICAvLyBjcmVhdGVkIGlzIHRoZSBpbml0aWFsIHNpemUgYmVmb3JlIGFkanVzdG1lbnQ7IG9ubHkgcG9zdC1hZGp1c3RtZW50IGFjdHVhbC9maW5hbCBtdXN0IG1hdGNoLgogICAgaWYgKGxhYmVsID09PSAnY3JlYXRlZCcpIGNvbnRpbnVlOwogICAgaWYgKGFjdHVhbCAmJiAoYWN0dWFsLndpZHRoICE9PSByZXF1ZXN0LndpZHRoIHx8IGFjdHVhbC5oZWlnaHQgIT09IHJlcXVlc3QuaGVpZ2h0KSkKICAgICAgcmV0dXJuIGZhaWwoYFZJRVdQT1JUX1ZFUklGWV9GQUlMRUQ6ICR7bGFiZWx9IOWunua1i+inhuWPoyAke2FjdHVhbC53aWR0aH3DlyR7YWN0dWFsLmhlaWdodH0g5pyq6L6+5Yiw55uu5qCHICR7cmVxdWVzdC53aWR0aH3DlyR7cmVxdWVzdC5oZWlnaHR9YCk7CiAgfQogIHJldHVybiB7IHZlcmlmaWVkOiB0cnVlLCBvcGVuZWQ6IG9wZW5lZElkLCB0YXJnZXQ6IHsgd2lkdGg6IHJlcXVlc3Qud2lkdGgsIGhlaWdodDogcmVxdWVzdC5oZWlnaHQgfSwgb2JzZXJ2ZWQ6IHZwIH07Cn0KZnVuY3Rpb24gbWFpbihhcmd2KSB7CiAgY29uc3QgYWN0aW9uID0gYXJndi5zaGlmdCgpOwogIGlmIChhY3Rpb24gIT09ICd2ZXJpZnknKSB0aHJvdyBFcnJvcign55So5rOV77yadmlld3BvcnQuY2pzIHZlcmlmeSAtLXJlc3VsdCA8TUNQ57uT5p6cSlNPTj4g5oiWIC0tcmVzdWx0LWZpbGUgPOi3r+W+hD4nKTsKICBjb25zdCBvcHRzID0ge307CiAgd2hpbGUgKGFyZ3YubGVuZ3RoKSB7CiAgICBjb25zdCBhcmcgPSBhcmd2LnNoaWZ0KCksIG5hbWUgPSBhcmcuc2xpY2UoMik7CiAgICBpZiAoIWFyZy5zdGFydHNXaXRoKCctLScpIHx8ICFbJ3Jlc3VsdCcsJ3Jlc3VsdC1maWxlJ10uaW5jbHVkZXMobmFtZSkgfHwgT2JqZWN0Lmhhc093bihvcHRzLG5hbWUpKSB0aHJvdyBFcnJvcign5Y+C5pWw5peg5pWI5oiW6YeN5aSN77yaJyArIGFyZyk7CiAgICBvcHRzW25hbWVdID0gYXJndi5zaGlmdCgpOwogICAgaWYgKCFvcHRzW25hbWVdIHx8IG9wdHNbbmFtZV0uc3RhcnRzV2l0aCgnLS0nKSkgdGhyb3cgRXJyb3IoJ+e8uuWwkeWPguaVsOWAvO+8micgKyBhcmcpOwogIH0KICBpZiAoIW9wdHMucmVzdWx0ICYmICFvcHRzWydyZXN1bHQtZmlsZSddKSB0aHJvdyBFcnJvcigndmVyaWZ5IOmcgOimgSAtLXJlc3VsdCA8anNvbj4g5oiWIC0tcmVzdWx0LWZpbGUgPOi3r+W+hD4nKTsKICBjb25zdCByYXcgPSBvcHRzWydyZXN1bHQtZmlsZSddID8gcmVxdWlyZSgnbm9kZTpmcycpLnJlYWRGaWxlU3luYyhvcHRzWydyZXN1bHQtZmlsZSddLCd1dGY4JykgOiBvcHRzLnJlc3VsdDsKICBsZXQgcGFyc2VkOyB0cnkgeyBwYXJzZWQgPSBKU09OLnBhcnNlKHJhdy5yZXBsYWNlKC9eXHVGRUZGLywnJykpOyB9IGNhdGNoIHsgdGhyb3cgRXJyb3IoJ+aWsOW7uuagh+etvue7k+aenOS4jeaYr+WQiOazlSBKU09OJyk7IH0KICBjb25zdCBvdXRjb21lID0gdmVyaWZ5UmVzdWx0KHBhcnNlZCk7CiAgaWYgKCFvdXRjb21lLnZlcmlmaWVkKSBwcm9jZXNzLmV4aXRDb2RlID0gMTsKICByZXR1cm4gb3V0Y29tZTsKfQppZiAocmVxdWlyZS5tYWluID09PSBtb2R1bGUpIFByb21pc2UucmVzb2x2ZSgpLnRoZW4oKCkgPT4gbWFpbihwcm9jZXNzLmFyZ3Yuc2xpY2UoMikpKQogIC50aGVuKHZhbHVlID0+IGNvbnNvbGUubG9nKEpTT04uc3RyaW5naWZ5KHZhbHVlKSkpLmNhdGNoKGUgPT4geyBjb25zb2xlLmVycm9yKGUubWVzc2FnZSk7IHByb2Nlc3MuZXhpdENvZGUgPSAxOyB9KTsKbW9kdWxlLmV4cG9ydHMgPSB7IHZlcmlmeVJlc3VsdCwgbWFpbiB9Owo='
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $env:USERPROFILE ('.dsh\dsh-control-windows\skills-backup-' + $stamp)
$summary = @()
function Save-Backup($target, $rel) {
  $bakDir = Join-Path $backup (Split-Path $rel -Parent)
  New-Item -ItemType Directory -Path $bakDir -Force | Out-Null
  Copy-Item -LiteralPath $target -Destination (Join-Path $bakDir (Split-Path $rel -Leaf))
}

# 1) viewport.cjs: insert shared_window_preserved handoff before the strict applied_verified check.
$vpRel = 'dsh-browser-execution\viewport.cjs'
$vp = Join-Path $SkillsRoot $vpRel
if (!(Test-Path -LiteralPath $vp)) {
  $summary += [pscustomobject]@{ file=$vpRel; status='missing' }
} else {
  $text = [System.IO.File]::ReadAllText($vp, [System.Text.Encoding]::UTF8)
  $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
  if ($text.Contains('shared_window_preserved')) {
    $summary += [pscustomobject]@{ file=$vpRel; status='already_patched' }
  } elseif (!$text.Contains('function verifyResult')) {
    # Older DevFlow config-only viewport.cjs (settings|save|bind|plan|serve):
    # replace with the read-only verify contract single source (plugin owns sizing).
    Save-Backup $vp $vpRel
    $updated = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($verifyB64))
    [System.IO.File]::WriteAllText($vp, $updated, [System.Text.UTF8Encoding]::new($false))
    $summary += [pscustomobject]@{ file=$vpRel; status='replaced_with_verify_contract' }
  } else {
    $m = [regex]::Match($text, '(?m)^([ \t]*)if\s*\(\s*!vp\s*\|\|\s*vp\.status\s*!==\s*''applied_verified''\s*\)\s*return fail\(')
    if (!$m.Success) {
      $m2 = [regex]::Match($text, '(?m)^([ \t]*)if\s*\(\s*vp\.status\s*!==\s*''applied_verified''\s*\)\s*return fail\(')
      $m = $m2
    }
    if (!$m.Success) {
      $summary += [pscustomobject]@{ file=$vpRel; status='unexpected_content'; hint='applied_verified guard not found' }
    } else {
      $indent = $m.Groups[1].Value
      $block = [string]::Join($nl, @(
        ($indent + '// A shared user window is deliberately left at its original size; this is a'),
        ($indent + '// valid read-only handoff. Isolated windows keep the strict contract below.'),
        ($indent + 'if (vp.status === ''shared_window_preserved'' && vp.applied === false && vp.windowType === ''shared'') {'),
        ($indent + '  return { verified: true, sharedWindowPreserved: true, opened: openedId, observed: vp };'),
        ($indent + '}')
      ))
      Save-Backup $vp $vpRel
      $updated = $text.Insert($m.Index, $block + $nl)
      [System.IO.File]::WriteAllText($vp, $updated, [System.Text.UTF8Encoding]::new($false))
      $summary += [pscustomobject]@{ file=$vpRel; status='patched' }
    }
  }
}

# 2) SKILL.md: append one idempotent clarification block; no assumption about baseline wording.
$marker = '<!-- dshcw-shared-window-handoff -->'
$note = [string]::Join("`n", @(
  '',
  $marker,
  '## 共享窗口与独立窗口交接（dsh-control-windows 0.1.9+）',
  '',
  '普通 `new-tab` 落在用户真实浏览器的共享原生窗口时，插件保留原窗口尺寸与其他标签，返回 `status:"shared_window_preserved"`、`applied:false`、`windowType:"shared"` 与有效 `opened.id`；`viewport.cjs verify` 返回 `sharedWindowPreserved:true`，可继续只读导航与结构读取，不视为失败，也不得声称已套用默认尺寸。需要独立视口或隔离登录态时用 `dsh:new-tab`，它仍严格返回 `status:"applied_verified"` 且目标与实测一致。',
  '',
  'Shared-window handoff (dsh-control-windows 0.1.9+): a plain `new-tab` in the user''s connected browser preserves the existing native window and returns `shared_window_preserved`, `applied:false`, `windowType:"shared"` with a valid `opened.id`; `viewport.cjs verify` returns `sharedWindowPreserved:true` and read-only navigation may continue. Use `dsh:new-tab` for an isolated viewport or sign-in session, which keeps the strict `applied_verified` contract.'
))
foreach ($rel in @('dsh-browser-execution\SKILL.md', 'axns-devflow-ext-browser-control\SKILL.md')) {
  $target = Join-Path $SkillsRoot $rel
  if (!(Test-Path -LiteralPath $target)) { $summary += [pscustomobject]@{ file=$rel; status='missing' }; continue }
  $text = [System.IO.File]::ReadAllText($target, [System.Text.Encoding]::UTF8)
  if ($text.Contains($marker)) { $summary += [pscustomobject]@{ file=$rel; status='already_patched' }; continue }
  Save-Backup $target $rel
  $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
  $append = ($note -replace "`n", $nl)
  $sep = if ($text.EndsWith($nl)) { '' } else { $nl }
  [System.IO.File]::WriteAllText($target, $text + $sep + $append + $nl, [System.Text.UTF8Encoding]::new($false))
  $summary += [pscustomobject]@{ file=$rel; status='patched' }
}
if (($summary | Where-Object { $_.status -eq 'patched' }).Count -gt 0) { Write-Host ("Backup: " + $backup) }
$summary | ConvertTo-Json -Depth 3