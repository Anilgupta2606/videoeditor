# HEART Studio for Mac

Choose **Import video** to start a single-video project. Scrub the playhead to inspect a frame. **Play edited preview** renders up to six seconds from that position with the current picture and audio settings.

| Tool | What you can edit |
| --- | --- |
| Frame & trim | Draw a crop on the source frame or set the start and end at the playhead. **Make Short from playhead** starts a 9:16 edit of up to three minutes. Use **9:16 fit** to keep the whole picture with black padding. |
| Hook & banner | Enter an opening hook, set its duration, and add the banner that follows. Clear a field to remove that layer. On supported Macs, enter a topic to get suggestions from Apple Intelligence on-device. |
| Host & watermark | Choose a host image or video for a lower-left overlay. Studio remembers the last four host pictures and shows thumbnails for reuse. Enter a channel name for a lower-right text watermark. The inspector shows when the preview is updating. |
| Remove watermark | Scrub to a frame showing the mark, choose **Draw watermark area**, then drag around it. Set start and stop times if needed. Choose **AI fill on this Mac** to reconstruct the rectangle from surrounding details in each frame. This is slower and can flicker on motion. Leave it off for fast edge interpolation. A moving mark may leave the rectangle. |
| Sound | Mute the original, mix in a music file, or replace the original audio. Music loops if needed. |
| Color & detail | Apply a grade, sharpen detail, or resize with Lanczos scaling. Full HD and 4K set the short side to 1080 and 2160 pixels respectively. |

**Export MP4** writes the edited picture and sound. A project saved from the folder menu keeps your settings and references the original media. Keep the source video, host and music files at the paths where you imported them.

## Build

Requires macOS 26 or later, the Swift compiler with the macOS 26 or newer SDK, and Homebrew FFmpeg with drawtext and delogo. From the repository root, run:

```sh
native/build.sh "$HOME/Applications/HEART Studio.app"
```

The app runs independently of the HEART helper. Video processing and optional Apple Intelligence title suggestions run on the Mac.

Install optional offline AI fill with `native/install-fill.sh`. It installs a Python 3.12 environment and downloads checksum-verified [LaMa ONNX weights](https://huggingface.co/Carve/LaMa-ONNX) under Application Support. Video frames stay on the Mac.
