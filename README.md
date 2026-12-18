# HEART Studio

[Open the web editor](https://anilgupta2606.github.io/videoeditor/) · [Open on this Mac](http://127.0.0.1:8937/)

Install the rendering bridge once on the Mac where you edit. The GitHub Pages site contains the interface. Imported media, previews and exports are processed on the Mac. The browser may ask for local network access.

[HEART Studio Help](./HELP.md) covers each editing panel, common workflows and troubleshooting.

## Install

Requires macOS 26+, Xcode command-line tools, Node.js, Python 3 and Homebrew FFmpeg with drawtext and delogo.

```sh
git clone https://github.com/Anilgupta2606/videoeditor.git ~/videoeditor
cd ~/videoeditor
./install.sh
```

The bridge starts at login. After updating the checkout, run `./install.sh` again. To install offline watermark inpainting, run `native/install-fill.sh`. The native Mac app shares this renderer. Build it with `native/build.sh "$HOME/Applications/HEART Studio.app"`.

## Edit a video

Import a video, scrub to a frame, and adjust Picture, Titles, Brand or Sound. Play edited preview renders six seconds. Export MP4 creates a downloadable copy. Cancel stops an active render. Unused sessions expire after an hour.

For watermark removal, draw the source area, enter the time range and choose **Apply selected area and times**. An empty end time means the rest of the video. Use watermark opacity to adjust a new channel mark.

The YouTube panel can format a Short, save a thumbnail, prepare publishing metadata and download post.md. Public footage uses HEART’s configured model sequences for writing, checks and visual analysis. Private material uses Apple Private Cloud through the HEART helper. Studio does not publish to YouTube. See [Commentary and model settings](HELP.md) for the 10-second presenter workflow.

For direct Instagram Reel and YouTube imports, install yt-dlp with Homebrew or in `.build/tools` as a Python virtual environment using `pip install 'yt-dlp[default]'` inside that environment. Choose **Import a video link**, paste a public Instagram Reel, YouTube video or Shorts URL, then click **Import link**. Instagram share parameters such as `?igsh=…` are stripped. If the platform restricts a download, use **Import video** with a local copy.

### Sound and host suggestions

In **Sound**, select a music file to mix or replace the original track. **Remove voice, keep background** separates vocals locally. **Caption original speech** burns timed subtitles into the preview and exported MP4 even if the original audio is muted or replaced. Install Homebrew whisper-cpp and run `./install-audio.sh` once for those two options. Vocal separation is approximate.

**Suggest a chart song** checks the selected country’s Apple top songs chart and uses HEART to choose a match. If AI is unavailable it shows the chart leader. The recommendation links to the song; importing a music file is a separate action. These rankings measure Apple chart popularity.

The **Brand** panel keeps the six most recently selected host pictures in this browser. Click a thumbnail to apply it again.

With **Caption original speech** enabled, Studio first uses HEART’s existing word transcription, cue grouping and animated subtitle writer from the local HEART checkout (`~/AI`, or `HEART_AI_DIR`). The HEART helper service can be offline. Choose classic, karaoke, pop, boxed or minimal captions and place them at the top, middle or bottom. If HEART is unavailable or returns no words, Studio uses plain Whisper subtitles. The finished preview and export report which engine actually ran.

### Analyze a Short

Import footage and open **Analyze → Analyze imported footage**. Each timestamp can play a preview. Opening and framing suggestions have **Preview change** and **Apply change** controls. For a vertical crop, choose **Follow subject**. To correct a shot, move the playhead, click **Set subject at playhead**, and click the subject. A drawn crop takes precedence.

In **Sound**, add a music file and enable **Lower added music during speech** to follow the transcribed speech intervals. After exporting, choose **Review last export** for timestamps on the finished MP4, including silence, peaks, lettering and possible overlay collisions. Previews keep the last full export available. Visual checks use sampled frames and speech checks require the local transcription tools.

In **YouTube**, choose footage alone or add examples from the Anime or Mystery channel snapshot to draft an editable post.md. Drafts use the latest export when available, otherwise the source. Channel views are historical context.

### Like and subscribe

In **Brand → Like and subscribe**, choose **Brandvideo** for the animated red sticker and closing badge, or **Copyshort** for the closing badge alone. Use **Preview like and subscribe** to jump to the first effect. Both styles place the closing badge low on the frame during the final 1.8 seconds. The closing badge requires a trimmed length of at least 6 seconds and the red sticker requires 9 seconds. Choose **Off** to export without adding an overlay.

### Switching channels and comparing edits

A successful source import starts a fresh edit and detaches the host and music. In **Brand**, save or apply separate Anime and Mystery presets in this browser. A preset includes the host, watermark, caption styling, banner placement and subscribe style. **Reuse previous branding** carries just those settings to the next video. Applying a channel preset also selects its publishing reference. Loading a web project restores saved settings over the version defaults. Reattach its host and music as needed.

Click a labeled timeline span to play the edit from that overlay’s start. **Compare at playhead** prepares a paused edited preview, then lets you switch between the source and edited frames at that point. The playhead is clamped to the trimmed interval for comparison. Source findings play original footage and audio. Up to 48 manual tracking corrections are supported per project.

Run the bridge tests with `node --test bridge/*.test.mjs`. With the updated local bridge running and Chrome installed, run `node tests/edit-session-browser.mjs` for the editing-session regression checks using generated footage.

## Sequence editing

Split at the playhead, drag numbered shots to reorder, delete sections, or import another video. Insert the new clip after a shot or cover its picture while retaining the original sound. **Use as cold open** moves the selected moment to the front. Sequence controls include speed, two-point zoom, per-shot exposure, temperature, saturation, grade strength, independent source/music gain and fades. HEART can suggest a grade from sampled measurements. Compare at the playhead to inspect the result. The first clip sets the sequence canvas and cadence.

**Transcript** lets you transcribe a source, correct and retime cues, add a second language, apply a channel spelling dictionary, split or remove captions, export SRT, remove a spoken section, move it to the opening, or shorten a pause. **Layers** provides timing handles and placement. **Sound** measures source, dialogue, music and the export mix, including a draft mix before export.

Use Undo/Redo for up to 40 editing states. Save A/B opening versions under Sequence. Import the same primary file to recover a browser autosave, then relink any requested media. Version 2 project files keep edit settings, publishing text and media references. Cached low-resolution previews speed up repeated playback. Export uses the full render settings.

## Import publishing details

**Import video** accepts a video and its Markdown document together. For a video selected alone, Studio checks Downloads and HEART video project folders under Movies/AI Videos. It verifies video contents before loading the accompanying post.md. If matches disagree or the file is elsewhere, select the document in **YouTube → Open accompanying post.md**. All Markdown sections are retained in the editable publishing field. Use **Copy all post details** or **Save post.md**.

Under **Brand → Like and subscribe**, choose the sticker alone (9 seconds minimum), the closing badge alone (6 seconds minimum), or **Both**. Both uses one sticker and one closing badge on eligible clips. On 6–9 second clips only the badge fits. Timing uses the trimmed length.

## Titles on import

Studio reads existing HEART hook and banner blocks when a video comes with a publishing document. Otherwise, the Mac uses sampled footage, visible text and available speech with HEART’s publishing rules to draft the post and fill missing titles. The generated Markdown stays in the session until you choose to save it. In **Titles**, request more footage-based pairs, choose a pair, or edit either line. Uncheck **Use hook** or **Use banner** to omit it while retaining the text. **Place hook in preview** and **Place banner in preview** open a framed still: drag the words to move them and the arrow to resize. Use Preview to check timing. In **Brand**, HEART’s commentary picture is the default host when available. A custom host takes precedence, and you can switch the default off.


### Local face replacement

Run `./install-face.sh` once on the bridge Mac with Python 3.12 installed. This installs MediaPipe Face Landmarker and OpenCV SFace under `~/Library/Application Support/HEART Studio/Face`. Built-in and uploaded portraits work locally. Generating a portrait from a description uses the local Draw Things HTTP server. See **Face** in [HELP.md](HELP.md).
