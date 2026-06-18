# Love Story

一个面向情侣双人使用的纪念网站项目，基于原仓库 [MiTaosot/I_Love_Day](https://github.com/MiTaosot/I_Love_Day) 与参考做了本地复现和持续定制。

这份 README 以当前项目为准，重点说明怎么运行、怎么登录、怎么部署，以及现在已经有哪些功能。

## 项目简介
<img width="2467" height="1401" alt="image" src="https://github.com/user-attachments/assets/35f70c1c-06a8-44d6-ba74-a1c961d5d156" />
<img width="2413" height="1158" alt="image" src="https://github.com/user-attachments/assets/feb02b46-11b4-4ac5-9b6c-22be51c914b3" />

这个站点适合用来记录两个人的日常和纪念内容，核心形态包括：

- 首页轮播与恋爱计时
- 文章 / 日记
- 爱情相册
- 纪念日事件
- 留言板
- 双人登录与后台管理

在你当前这份项目里，还额外做了几项比较显眼的前端功能：

- 首页固定轮播图配置
- 背景音乐播放器
- 前台相册直接上传图片
- 爱情相册 3D 爱心墙 / Memory Wall
- 相聚距离展示
- 点击距离后打开真实地图

## 当前技术栈

- PHP 7.4+
- MySQL / MariaDB
- HTML / CSS / JavaScript
- Font Awesome
- 可选：FFmpeg
- 地图弹窗：Leaflet + OpenStreetMap

## 目录结构

```text
I_Love_Day/
├─ admin/                后台页面
├─ api/                  前后端接口
├─ assets/               CSS、JS、图片、第三方前端资源
├─ config/               全局配置与数据库配置
├─ core/                 数据库、认证、通用函数
├─ database/             数据库结构文件
├─ uploads/              上传内容
├─ views/                前台视图模板
├─ index.php             首页入口
├─ login.php             登录 / 注册入口
├─ install.php           安装向导
├─ LOCAL_RUN.md          本地运行说明
└─ README.md
```

## 主要功能

### 前台

- 首页显示恋爱天数、统计卡片、轮播图
- 首页背景音乐播放器
- 文章 / 日记列表与详情
- 爱情相册展示，支持图片和视频
- 纪念日时间线
- 留言板
- 首页相聚距离徽章
- 点击距离后打开地图弹窗
- 爱情相册 3D Memory Wall 展示

### 后台

- 文章管理
- 相册管理
- 纪念日管理
- 留言管理
- 系统设置
- 首页轮播图配置
- 距离信息配置
- Turnstile 登录验证配置
- 图片与视频上传限制配置
- 视频转码与清理工具

### 账号与权限

这个项目目前仍然是“双人站点”模式：

- 只允许 `user1` 和 `user2` 两个有效角色登录
- 最多只保留两位激活用户
- 登录入口：`/login.php`

## 本地运行

你的工作目录路径里有中文，所以项目提供了 PowerShell 启动脚本，通过临时映射 `M:` 盘来运行 PHP。

在项目根目录执行：

```powershell

.\start_i_love_day.ps1
```

启动后访问：

```text
http://127.0.0.1:8080/
```

登录页：

```text
http://127.0.0.1:8080/login.php
```

停止服务：

```powershell
.\stop_i_love_day.ps1
```

如果你是前台窗口直接启动的，也可以在运行窗口里按 `Ctrl + C` 停掉。

## 当前默认账号

根据当前项目的本地运行说明，默认网站账号是：

```text
love1 / love123456
love2 / love123456
```

注意：

- 这是网站登录账号，不是数据库账号
- 数据库配置写在 `config/database.php`

## 数据库配置

当前项目里的数据库配置文件是：

`config/database.php`

当前内容大致是：

- Host: `127.0.0.1`
- Port: `3306`
- Database: `i_love_day`
- Username: `root`

这部分是给 PHP 连数据库用的，不是网页登录账号。

## 安装与部署

### 方式一：直接使用当前本地项目

如果你已经有现成数据库和 `.installed` 文件，通常不需要重新安装，直接配置好 PHP 和 MySQL 就能跑。

### 方式二：走安装向导

如果你要部署到一台新机器，可以走 `install.php`：

1. 准备好 PHP、MySQL、Web 服务
2. 上传项目到站点目录
3. 在项目根目录创建 `enable_install.lock`
4. 访问 `/install.php`
5. 按页面步骤填写数据库信息、创建双人账号、设置站点基础信息
6. 安装完成后，系统会生成 `.installed`

建议安装完成后：

- 删除或禁用 `enable_install.lock`
- 不再暴露 `install.php`
- 修改 `config/config.php` 里的 `SECRET_KEY`

## 配置重点

### 1. 基础配置

文件：

`config/config.php`

建议优先检查：

- `DEBUG_MODE`
- `SECRET_KEY`
- `SITE_NAME`
- 上传目录和上传大小
- Session 安全配置

### 2. 后台系统设置

后台入口：

```text
/admin/settings.php
```

当前可在后台配置的重点项目包括：

- 网站标题与描述
- 恋爱开始时间
- 首页主 Banner
- 首页固定轮播图
- 相聚距离开关、地点名、经纬度、手动公里数
- Cloudflare Turnstile
- 图片优化
- 上传大小限制

## 背景音乐播放器

当前项目已经接入了首页背景音乐播放器，适合放你们自己的歌单。它不是单纯塞一个音频标签，而是做成了一个独立的前端模块。

现在这套播放器的大致特点是：

- 首页可直接展开和收起播放器面板
- 支持播放、暂停、上一首、下一首和歌单切换
- 支持歌曲封面显示
- 支持记住上次播放的歌曲和音量
- 可以通过配置文件控制是否启用、是否自动播放、循环方式和排序方式

相关文件位置：

- 歌单配置：`assets/music/playlist.json`
- 音乐文件目录：`assets/music/tracks/`
- 封面图片目录：`assets/music/covers/`
- 播放器脚本：`assets/js/modules/music-player.js`

`playlist.json` 里目前已经放了多首歌曲，你后续可以继续直接增删。常用配置项包括：

- `enabled`：是否启用播放器
- `autoplay`：是否尝试自动播放
- `defaultVolume`：默认音量
- `loop`：循环方式
- `order`：播放顺序
- `remember`：是否记住上次播放状态
- `audio`：歌曲列表

每首歌通常包含这些字段：

- `name`：歌曲名
- `artist`：歌手
- `url`：音频文件路径
- `cover`：封面图路径

需要注意：

- 浏览器通常会限制自动播放，所以即使配置了 `autoplay: true`，第一次访问时也可能还是要用户手动点一下播放
- 如果暂时不想显示播放器，可以把 `enabled` 改成 `false`
- 新增音乐时，建议把文件名保持得简单一点，后续维护会省心很多

## 视频与 FFmpeg

项目可以不装 FFmpeg，但有些功能会受影响。

### 不安装 FFmpeg

仍然可以：

- 上传图片
- 上传部分浏览器可直接播放的视频
- 正常浏览大部分页面

但可能缺少：

- 视频统一转码
- 自动生成视频封面
- 后台批量转码能力

### 安装 FFmpeg 后

体验会更完整，尤其是视频相册和文章视频。

## 真实地图功能说明

当前项目里的“相聚距离”已经不是静态效果图了，而是：

- 首页显示距离徽章
- 点击后打开地图弹窗
- 使用真实地图底图
- 显示双方头像、地点与连线路径

相关配置在后台系统设置里。

## 3D 爱情相册说明

当前项目已经整合了 3D Memory Wall 效果，用于爱情相册展示。

特点：

- 更偏作品感展示
- 支持图片聚合展示
- 配合当前首页与相册风格做过样式适配

如果后续你继续调整视觉，这一块主要看：

- `assets/js/`
- `assets/css/style.css`
- `views/home.php`

## 常用入口

```text
/                  首页
/login.php         登录页
/albums.php        相册列表
/articles.php      文章列表
/events.php        纪念日
/messages.php      留言板
/admin/            后台
/admin/settings.php 系统设置
```

## 开发说明

如果你准备继续改这个项目，建议优先从这几块入手：

- 前台布局：`views/` + `assets/css/`
- 页面交互：`assets/js/`
- 登录和用户：`core/Auth.php`
- 数据读写：`core/Database.php`、`core/helpers.php`
- 系统设置：`admin/settings.php`

## 已知情况

- 部分旧文件在终端里可能会显示乱码，这和文件历史编码有关
- 项目功能本身可以正常运行，但后续继续改文件时建议统一按 UTF-8 维护
- 当前 README 已按当前项目状态重新整理，不再沿用旧版说明里的混乱内容

## 原项目致谢

本项目基于原仓库二次整理和定制，在这里向原作者表示感谢。

- 原项目：[`MiTaosot/I_Love_Day`](https://github.com/MiTaosot/I_Love_Day)
- 作者：`MiTao`

原项目提供了这个网站的整体思路、基础结构和不少页面实现，也给后续的个性化改造留出了很好的空间。

如果你继续公开分发、二次开发或长期维护这个项目，建议保留这段来源说明，也尊重原作者的开源成果。
