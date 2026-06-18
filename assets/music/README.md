# Background Music

Put audio files in `tracks/` and cover images in `covers/`, then edit `playlist.json`.

Example:

```json
{
  "enabled": true,
  "defaultVolume": 0.5,
  "theme": "#c79b7a",
  "loop": "all",
  "order": "list",
  "remember": true,
  "showWhenEmpty": true,
  "audio": [
    {
      "name": "千千阙歌",
      "artist": "陈慧娴",
      "url": "/assets/music/tracks/qianqianquege.mp3",
      "cover": "/assets/music/covers/qianqianquege.jpg"
    }
  ]
}
```

Notes:

- Keep file names simple, for example `qianqianquege.mp3`.
- Browser autoplay is usually blocked. Visitors need to click play once.
- Set `"enabled": false` if you want to temporarily hide the player.
