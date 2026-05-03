$mem = Get-CimInstance Win32_OperatingSystem
$total = [math]::Round($mem.TotalVisibleMemorySize / 1024, 2)
$free = [math]::Round($mem.FreePhysicalMemory / 1024, 2)
$used = $total - $free
$percent = [math]::Round(($used / $total) * 100, 1)
Write-Output ('Total: ' + $total + ' MB | Used: ' + $used + ' MB | Free: ' + $free + ' MB | Usage: ' + $percent + '%')
