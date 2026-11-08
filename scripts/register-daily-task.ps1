# Registers (or replaces) a per-user Windows scheduled task that runs scripts/daily.mjs every day at 07:00
# local time. Run it yourself:  powershell -ExecutionPolicy Bypass -File scripts/register-daily-task.ps1
# Remove it:                    Unregister-ScheduledTask -TaskName CareerRadarDaily -Confirm:$false
# Limits: the PC must be on and you must be signed in, and Docker Desktop must be able to start.
# A run missed while the PC was off starts as soon as possible afterwards.
param([string]$At = '07:00')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$root\scripts\daily.mjs`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName 'CareerRadarDaily' -Description 'Career Radar: back up, collect employer feeds, reassess' `
  -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Get-ScheduledTask -TaskName 'CareerRadarDaily' | Select-Object TaskName, State
Write-Output "Next run: $((Get-ScheduledTaskInfo -TaskName 'CareerRadarDaily').NextRunTime)"
