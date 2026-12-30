---
name: free-ai-video-guide
description: Guides creators through free and open-source AI video generation and editing pipelines using Wan, LTX-Video, HunyuanVideo, ComfyUI, Whisper, and FFmpeg with zero paid subscriptions.
license: MIT
---

# Free AI Video Guide

Use this skill when a user wants to generate, edit, upscale, or subtitle AI videos using **free and open-source** tools instead of paid SaaS subscriptions.

## Recommended Free & Open-Source Stack

1. **Text-to-Video / Image-to-Video (Open Weights)**:
   - **Wan 2.1 / 2.2**: High-quality open-source video generation; runs locally via ComfyUI or free Hugging Face Spaces.
   - **LTX-Video**: Fast, lightweight open model suitable for lower-VRAM consumer GPUs (8–12 GB).
   - **HunyuanVideo & CogVideoX**: Strong cinematic motion and prompt adherence for open local workflows.
2. **Orchestration & Workflows**:
   - **ComfyUI**: Node-based visual workflow runner for reproducible image-to-video, upscaling, and frame interpolation.
3. **Editing, Audio & Subtitles (100% Free)**:
   - **FFmpeg**: Automated trimming, concat, aspect-ratio cropping, loudness normalization (`-14 LUFS`), and caption burn-in.
   - **Whisper / faster-whisper**: Local, free speech-to-text `.srt`/`.ass` subtitle generation.
   - **Remotion / Kdenlive / DaVinci Resolve Free**: Programmatic or timeline-based final assembly.

## Workflow Guidelines

1. **Ask hardware constraints first**: Clarify GPU VRAM (or CPU-only / cloud Spaces) before recommending a model checkpoint or quantization (FP8/GGUF).
2. **Prefer Image-to-Video over raw Text-to-Video**: Generate a clean keyframe first, then animate it—this dramatically improves consistency and saves compute.
3. **Provide reproducible commands**: Give exact ComfyUI node chains, FFmpeg filtergraphs, or Whisper CLI commands rather than vague descriptions.
4. **Keep prompts cinematic and specific**: Include subject, camera movement, lighting, lens/framing, and motion speed.
