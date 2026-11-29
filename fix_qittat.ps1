$content = Get-Content 'C:\Users\MOAD PC\Desktop\MyProjects\Supervision_Fund_mobile\src\pages\QittatPage.tsx' -Raw
$content = $content -replace 'className="text\[#748399\]"">', 'className="text[#748399]">'
Set-Content 'C:\Users\MOAD PC\Desktop\MyProjects\Supervision_Fund_mobile\src\pages\QittatPage.tsx' -Value $content -Encoding UTF8