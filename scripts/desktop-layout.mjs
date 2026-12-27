import { spawnSync } from 'node:child_process';

// Run only for the launcher's private Chrome profile. Device scaling is fixed to 1
// in that profile, so the DOM reports the same pixels as the DPI-aware helper.
const native = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TileWindows {
  [StructLayout(LayoutKind.Sequential)] public struct Rect {public int left,top,right,bottom;}
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(int action,int param,out Rect area,int flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out Rect rect);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h,int attribute,out Rect rect,int size);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
  [DllImport("user32.dll")] public static extern int SetWindowRgn(IntPtr h,IntPtr region,bool redraw);
  [DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int x,int y,int right,int bottom);
  [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr region);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window,StringBuilder title,int capacity);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  delegate bool Callback(IntPtr h,IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Callback callback,IntPtr arg);
  public static System.Collections.Generic.Dictionary<IntPtr,string> Panels(uint owner) {
    var result = new System.Collections.Generic.Dictionary<IntPtr,string>();
    EnumWindows(delegate(IntPtr h,IntPtr unused){
      uint pid;
      GetWindowThreadProcessId(h,out pid);
      if(pid==owner && IsWindowVisible(h)) {
        var title=new StringBuilder(512);
        GetWindowText(h,title,512);
        result[h]=title.ToString();
      }
      return true;
    },IntPtr.Zero);
    return result;
  }
}
'@
[void][TileWindows]::SetThreadDpiAwarenessContext([IntPtr](-4))
$a = New-Object TileWindows+Rect
if (![TileWindows]::SystemParametersInfo(48,0,[ref]$a,0)) {throw 'Cannot read desktop work area'}
if (!$env:LG_TILE_REQUEST) {
  Write-Output "$($a.right-$a.left),$($a.bottom-$a.top)"
  exit 0
}
$request = $env:LG_TILE_REQUEST | ConvertFrom-Json
$w = [int]$request.width
$h = [int]$request.height
$count = [int]$request.count
$x0 = $a.left + [Math]::Floor(($a.right-$a.left-$count*$w)/2)
$y0 = $a.top + [Math]::Floor(($a.bottom-$a.top-$h)/2)
$seen = @{}
$deadline = [DateTime]::UtcNow.AddSeconds(120)
do {
  $panels = [TileWindows]::Panels($request.owner)
  foreach ($item in $panels.GetEnumerator()) {
    if ($item.Value -notmatch ' (\d+) / (\d+) \[(\d+)x(\d+)\]') {continue}
    $i = [int]$Matches[1]-1
    if ($i -lt 0 -or $i -ge $count -or [int]$Matches[2] -ne $count -or $seen.ContainsKey($i)) {continue}
    $cw = [int]$Matches[3]
    $ch = [int]$Matches[4]
    $hwnd = $item.Key
    $r = New-Object TileWindows+Rect
    if (![TileWindows]::GetWindowRect($hwnd,[ref]$r)) {continue}
    $ow = $r.right-$r.left
    $oh = $r.bottom-$r.top
    if ($cw -gt $ow -or $ch -gt $oh -or $cw -le 0 -or $ch -le 0) {continue}
    if ($request.framed) {
      # Only the visible frame occupies a slot. Chrome also reserves invisible
      # resize handles outside it. Position once, then leave the window alone.
      $frame = New-Object TileWindows+Rect
      if ([TileWindows]::DwmGetWindowAttribute($hwnd,9,[ref]$frame,16) -ne 0) {$frame=$r}
      $x = $x0+$i*$w-($frame.left-$r.left)
      $y = $a.top-($frame.top-$r.top)
      $width = $w+$ow-($frame.right-$frame.left)
      $height = $a.bottom-$a.top+$oh-($frame.bottom-$frame.top)
      if ([TileWindows]::SetWindowPos($hwnd,[IntPtr]::Zero,$x,$y,$width,$height,20)) {
        $seen[$i]=$hwnd
      }
      continue
    }
    # Extra room avoids Chromium's minimum window width and rounded corners.
    if ($cw -lt $w+16 -or $ch -lt $h+16) {
      [void][TileWindows]::SetWindowPos($hwnd,[IntPtr]::Zero,$r.left,$r.top,($ow+[Math]::Max(0,$w+16-$cw)),($oh+[Math]::Max(0,$h+16-$ch)),20)
      continue
    }
    $border = [Math]::Floor(($ow-$cw)/2)
    $left = $border+[Math]::Floor(($cw-$w)/2)
    $top = $oh-$ch-$border+[Math]::Floor(($ch-$h)/2)
    if (![TileWindows]::SetWindowPos($hwnd,[IntPtr]::Zero,($x0+$i*$w-$left),($y0-$top),0,0,21)) {continue}
    $region = [TileWindows]::CreateRectRgn($left,$top,($left+$w),($top+$h))
    if ($region -eq [IntPtr]::Zero) {continue}
    if (![TileWindows]::SetWindowRgn($hwnd,$region,$true)) {
      [void][TileWindows]::DeleteObject($region)
      continue
    }
    $seen[$i]=$hwnd
  }
  if ($seen.Count -eq $count) {Write-Output "Aligned $count panels at $w x $h";exit 0}
  Start-Sleep -Milliseconds 400
} while ([DateTime]::UtcNow -lt $deadline)
throw "Only $($seen.Count) of $count Chrome panels could be aligned"
`;

function invoke(request = null) {
  const result = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', native],
    {
      windowsHide: true,
      timeout: 130000,
      encoding: 'utf8',
      env: { ...process.env, LG_TILE_REQUEST: request ? JSON.stringify(request) : '' }
    }
  );
  if (result.error || result.status !== 0) throw Error(result.error?.message || result.stderr);
  return result.stdout.trim();
}

export function desktopLayout(
  count,
  requestedWidth,
  area = invoke().split(',').map(Number),
  framed = false
) {
  const [available, usable] = area;
  // Reserve room for the Chrome app title bar in the shared projection.
  const height = framed ? usable - 54 : usable;
  const width = Math.min(Math.floor(available / count), requestedWidth ?? available);
  if (![width, height].every((n) => Number.isSafeInteger(n) && n > 0))
    throw Error('Invalid desktop dimensions');
  return { width, height, count, ...(framed ? { framed: true } : {}) };
}

export function alignDesktop(owner, layout) {
  return invoke({ owner, ...layout });
}
