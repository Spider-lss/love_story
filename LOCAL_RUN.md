# Local Run

This project is a direct local reproduction of `MiTaosot/I_Love_Day`.

## Start

Because the workspace path contains Chinese characters, PHP extensions are loaded through a temporary `M:` drive mapping.

```powershell
cd "D:\Desktop\其他文件\研一\my_fruit"
.\start_i_love_day.ps1
```

Open:

```text
http://127.0.0.1:8080/
```

Admin/login:

```text
http://127.0.0.1:8080/login.php
```

Default accounts:

```text
love1 / love123456
love2 / love123456
```

## Stop

Press `Ctrl + C` in the PowerShell window running the site.

If it is running in the background:

```powershell
cd "D:\Desktop\其他文件\研一\my_fruit"
.\stop_i_love_day.ps1
```
