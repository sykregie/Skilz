---
name: short-form-editor
description: Automates vertical short-form video editing for TikTok, Reels, and YouTube Shorts including 9:16 framing, silence removal, dynamic captions, and loudness normalization.
license: MIT
---

# Short-Form Editor

Use this skill when turning long videos, screen recordings, or raw clips into punchy 9:16 vertical videos for TikTok, Instagram Reels, or YouTube Shorts.

## Editing Pipeline

1. **Hook First (0–3s)**: Trim dead air and start immediately on the strongest visual or spoken hook.
2. **Silence & Filler Removal**: Detect silent gaps (`silencedetect` in FFmpeg) and tighten pacing without clipping word endings.
3. **9:16 Framing (`1080x1920`)**: Center-crop or split-screen gameplay/facecam cleanly while respecting platform safe zones (avoid bottom 20% and right-edge icons).
4. **Readable Subtitles**: Generate word-level or short-phrase `.srt`/`.ass` captions (3–5 words per line, high contrast outline/shadow, centered above the bottom safe zone).
5. **Broadcast Audio**: Normalize dialogue to `-14 LUFS` with true peak `-1 dBTP` so clips sound crisp on mobile speakers.
6. **Export Settings**: H.264 (`libx264`), `yuv420p`, `30` or `60` fps, AAC `192k`, `+faststart` for instant mobile playback.
