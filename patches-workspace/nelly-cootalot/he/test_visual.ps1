$ErrorActionPreference='Stop'
Add-Type -Path "$PSScriptRoot/VisualOrder.cs"
$order=[VisualOrder]::new()
$a=[string][char]0xe012
$b=[string][char]0xe013
foreach ($pair in @(
    @("$a$b!", "!$b$a"),
    @("$a R!dx5pF2z.", ".R!dx5pF2z $a"),
    @("$a (B-10) $b","$b (B-10) $a"),
    @("$a 30 $b","$b 30 $a"),
    @("$a <i>$b","<i>$b</i> $a"),
    @("$a</i> $b","$b <i>$a</i>"),
    @("<b>$a$b</b>","<b>$b$a</b>"),
    @("Continue","Continue")
)) {
    if ($order.Line($pair[0]) -cne $pair[1]) {throw "Unexpected ordering for $($pair[0])"}
}
Write-Output "8 visual order cases passed"
