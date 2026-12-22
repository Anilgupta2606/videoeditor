# HEART Studio Help

[Open HEART Studio](https://anilgupta2606.github.io/videoeditor/) · [Open directly on your Mac](http://127.0.0.1:8937/)

Hover over a small ⓘ beside a feature for an explanation and how to use it. You can also focus it with Tab or tap it. Press Escape or tap elsewhere to close it.

## Edit on a phone or tablet

1. Keep your Mac awake with Studio and Tailscale running. On the Mac, open **Open Studio on your phone** above **Import from a link** and copy the private link.
2. Connect Tailscale on the phone with the same account. Open the private link in Safari or Chrome and bookmark it. If you opened the public page, paste the link into **Open private Studio** instead.
3. Tap **Import from a link**, paste a public Reel or YouTube URL, then tap **Import link**. To use footage on the phone, tap **Choose video**. Wait for the upload to finish.
4. Swipe the tool row sideways to find more tabs. Tap a tab to jump to its controls. Drag overlays with a finger. Use the earlier and later shot buttons to reorder shots.
5. Keep the tab open during preview and export. Tap the MP4 or ZIP download link when ready. Browser storage and unsaved edits are separate on each device. Use a portable project with media to transfer an edit.

If imports are disabled, check Tailscale on both devices and tap **Retry connection**. The Mac processes imports, AI requests and exports. The phone needs permission for its own microphone. Large projects can exceed mobile browser memory.

### One-time Mac setup

With Tailscale signed in, run `node enable-mobile.mjs` in the Studio repository and restart the Studio helper with `launchctl kickstart -k gui/$UID/local.heart.studio.web`. This uses private Tailscale Serve on port 9443. To switch it off, run `/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --https=9443 off`. Other ports stay unchanged.

## Make your first Short

1. Click **Import video**, or expand **Import from a link** and paste a public Instagram Reel, YouTube video or YouTube Shorts URL.
2. Open **Titles**. Review the suggested opening hook and banner. Edit either line, choose another pair, or switch each overlay off independently.
3. In **Picture**, choose **9:16 fit** to keep the full frame or **9:16 fill** to crop to vertical. Set the trim start and end.
4. In **Brand**, check the host, watermark and **Like and subscribe** settings. In **Sound**, enable captions or add music.
5. Click **Play edited preview**. Move the playhead and preview again to check later sections. **Compare at playhead** switches between the source and edited frames.
6. Click **Export MP4**, then **Download video + post.md (ZIP)**. Unzip it to get the edited MP4 and the publishing text as it appeared at export. **Download edited MP4** is also available. Open **YouTube** for publishing details and **Thumbnail** for a cover image.

## Import and publishing drafts

| I have… | What to do |
| --- | --- |
| A video on my Mac | Choose MP4, MOV, M4V, MKV or WebM. Each source import starts a fresh edit. |
| A video and its `post.md` | Select both files in the same import, or use **YouTube → Open accompanying post.md**. Studio keeps the full document. |
| A video from a HEART project | Select the video. Studio checks Downloads and folders under Movies/AI Videos for an exact content match before loading a sidecar. If automatic matching is ambiguous, open the Markdown yourself. |
| A public Reel or YouTube link | Paste the link under **Import from a link** and click **Import link**. The Mac needs yt-dlp. If the platform restricts the download, import your local copy. |

Studio keeps existing hook and banner text from an imported publishing document. HEART AI handles new title pairs, translation, suggested opening text and publishing drafts. Public originals use the same writer sequence as /clip pick. If HEART cannot supply grounded text, retry or write your own. Studio does not switch to a local text generator.

A generated draft appears in the **YouTube** tab. Studio keeps the generated Markdown out of browser autosave. **Save post.md** downloads it explicitly. **Save edits** can also include the publishing text in your project file.

## Picture and preview

| Control | How to use it |
| --- | --- |
| **Start / End** | Enter seconds on the current sequence timeline. Leave the end at zero or empty to use the remaining duration. |
| **Format** | **Original** keeps the aspect ratio. **9:16 fit** keeps the full picture with black padding as needed. Choose **9:16 fit (blurred background)** to fill that space with a soft, moving copy of the current frame while keeping the full picture sharp in the center. **9:16 fill** crops the picture to fill the frame. |
| **Crop shot edges** | Click a shot in the edit timeline, choose **Crop shot edges**, then drag around what you want to keep. Studio fits that area into the project frame. **Clear shot crop** restores that shot. |
| **Draw crop** | In **Edit timeline**, click **Crop picture edges** and drag a rectangle around the picture you want to keep. The crop changes the visible picture throughout the edit. To remove time, click **Trim video length** and set **Keep from** and **Keep until** in seconds. **Clear crop** removes it. A drawn crop takes precedence over tracking. |
| **Follow subject in 9:16 fill** | Follows sampled positions. For a correction, scrub to the problem frame, click **Set subject at playhead**, then click the subject. |
| **Resolution** | Choose Source, Full HD or 4K. Higher output resolutions upscale the picture. |
| **Color grade** | Choose Original, Vivid, Warm, Cool, Brighten, Contrast, Monochrome, Vignette or Denoise. **Sharpen detail** can be combined with a grade. |
| **Play edited preview** | Renders up to six seconds from the playhead at up to 640 px for faster playback. Export keeps your chosen resolution. The progress bar shows the current step and elapsed time. Use **Cancel preview** to stop. After a picture change, the finishing timeline may first rebuild the full base video. Click an overlay on the timeline to preview its section. |
| **Compare at playhead** | Compare the original and edited picture at the same time. Use this after cropping, grading or placing an overlay. |
| **Cancel** | Click once to stop the current operation, including an AI watermark preview or export. When the message changes from “Stopping this operation…” to “Operation cancelled.”, you can start another edit. |

## Titles and overlays

| I want to… | What to do |
| --- | --- |
| Try a different hook and banner | Click **Suggest other titles from footage** and select a pair. The button uses the imported footage. The **Topic** field is also available for music suggestions and HEART export review. |
| Change the words or skip an overlay | Edit **Opening hook** or **Banner after hook**. Uncheck **Use hook** or **Use banner** to keep the words available while omitting the overlay. |
| Change when the banner appears | Set **Hook duration**. By default, the banner follows the hook. If the hook is off, the banner starts immediately. Use **Layers** for custom timing. |
| Move or resize the text | Click **Place hook in preview** or **Place banner in preview**. Drag the text to position it and drag the arrow to resize it. You can also use **Text size**. **Place banner lower** sets the lower default position. |
| Set exact overlay timing | In **Layers**, select an overlay, enter **From** and **Until** in sequence seconds, then click **Apply layer**. For supported overlays, enter normalized positions from 0 to 1 or click **Place on monitor** and pick a point. **Restore automatic timing** clears the layer override. Draw the watermark removal region in **Brand**. |

**Example.** To show a hook for two seconds and then keep the banner on screen, enable both overlays and set **Hook duration** to `2`. Preview from the start to check the changeover.

## Brand

| Feature | How it works |
| --- | --- |
| **Host** | Studio uses your existing HEART commentary picture when available. Turn it off with the checkbox. A custom host picture or clip takes precedence. Choose **Left** or **Right** for the default corner. Recent pictures are available in this browser. |
| **Channel presets** | Select Anime or Mystery. **Save branding** stores the current branding for that channel. **Apply branding** recalls it, and **Reuse previous branding** carries branding from the previous edit. |
| **Like and subscribe** | Choose **Off**, **Animated sticker only**, the **Copyshort** closing badge, or **Both**. Use **Subscribe sticker size** (50–125%) and **Closing badge size** (50–160%) independently. Release a slider to see that graphic at its active time. Both start at 100% and are saved with the project and branding preset. The sticker slides in with a bouncing thumbs-up and white text on a transparent background. The closing badge fades in with a heart and white lettering over transparent space. The sticker needs at least 9 seconds of trimmed footage. The closing badge follows the new end after trimming or cutting. By default it appears for the final 1.8 seconds, or the whole clip if shorter. **Preview like and subscribe** jumps to the first eligible overlay. |
| **Add a watermark** | Enter **Watermark text** and adjust **Watermark opacity**. Use **Layers** to change its timing and position. |
| **Remove a watermark** | Scrub to a clear frame, click **Draw area**, and drag a rectangle around the mark. Enter the time range and click **Apply selected area and times**. Leave **Until** empty for the rest of the video. Use **AI fill on this Mac** if installed, or use the standard removal filter. Preview to check the result as the background moves. |

## Sequence and transcript

| I want to… | What to do |
| --- | --- |
| Cut or rearrange shots | In **Sequence**, move the playhead and click **Split at playhead**. Select a shot to delete it or move it earlier or later. You can also drag shots in the strip. |
| Join videos or add B-roll | Choose **Add video**. **Insert after selected shot** joins the clips. **Cover selected shot, keep its audio** uses the new picture over the selected shot’s sound. **Remove cutaway picture** clears the cover. The first clip sets the sequence canvas and cadence. |
| Change the opening | Use **Use next 2 seconds as cold open** to move the opening window at the playhead to the front. In **Transcript**, **Move sentence to opening** uses a spoken cue as the opening instead. |
| Adjust an individual shot | Set source in/out, speed from 0.5× to 2×, zoom from/to and zoom center. Set exposure, temperature, saturation and grade strength, or click **Suggest shot color**. Adjust source and music gain and fades, then click **Apply shot settings**. |
| Edit captions | In **Transcript**, click **Transcribe selected shot’s source**. Choose a cue, play its context, edit wording or times, and click **Save cue**. You can add, split or delete individual captions. |
| Cut using speech | **Remove from sequence** cuts the media covered by a cue. **Delete caption only** keeps the media. Choose a detected pause and use **Shorten pause to 0.2 s** to tighten it. |
| Use bilingual captions | Enter a **Second language** and use **Translate captions**, or edit the translation manually. Choose the Anime or Mystery dictionary for spelling corrections, one per line. Use **Download sequence SRT** for a separate subtitle file. |

## Sound and captions

- **Keep the original and add music.** Choose a music file, set **Music volume**, and enable **Lower added music during speech** if dialogue needs more space.
- **Replace the original.** Add a music file and enable **Replace original audio**. Use **Mute original audio** when you want to silence the source. **Remove voice, keep background** attempts to isolate and remove vocals while retaining other sound.
- **Caption original speech.** Enable it to burn captions into the video, including when the original audio is muted or replaced. Choose **HEART with Studio fallback** or **Studio plain captions**. HEART offers Classic, Karaoke, Pop, Boxed and Minimal, with bottom, middle or top placement. Studio reports the engine it used.
- **Check levels and fades.** Choose the current draft mix, source, dialogue, music or last export under **Measure audio** and click **Show waveform & loudness**. The fade controls apply to the selected shot.
- **Find music ideas.** Choose a country and click **Suggest a chart song**. It pulls from Apple’s chart for that country. Import a music file separately to use it in your edit.

## Analyze, export and publish

| Stage | What to use |
| --- | --- |
| Before editing | **Analyze → Analyze imported footage** shows sampled scene changes, speech, silence, peaks and possible openings. Click findings to play their timestamps. Preview or apply a suggested change when available. |
| After editing | **Export MP4** renders the full edit. **Analyze → Review last export** checks the rendered footage for issues such as overlay collisions, lettering, silence and peaks. |
| Get a second review | **YouTube → Review last export with HEART AI** uses the Mac’s HEART helper and sampled evidence from the finished export. |
| Prepare upload text | In **YouTube**, choose **Footage only**, **Anime** or **Mystery** for the channel reference. Click **Draft title, description & tags**. The latest export supplies the footage when available. Channel examples provide historical context. Use **Copy all post details** or **Save post.md**. |
| Prepare a Short and thumbnail | **Make a 9:16 Short** sets vertical fill from the playhead and limits the selected range to up to 180 seconds. **Thumbnail → Capture at playhead** previews a frame that you can download as a JPEG. Upload the finished file and paste the publishing details in YouTube Studio yourself. |

## Save and resume an edit

- **Undo / Redo** keeps up to 40 editing states for the active project.
- **Sequence → Opening versions** saves A and B in this browser. Select a slot and use **Open & preview** to compare.
- **Picture → Save edits** downloads a `.heartedit` project with settings and media references. Keep the original clips, host and music. To reopen it, import the primary source, click **Load edits**, then use **Sequence → Relink media** for any files Studio requests.
- **Sequence → Recover autosave for this source** restores edits saved in this browser. Import the same primary video first. **Cancel project restore** exits a pending relink.

## Setup and troubleshooting

The web page connects to a rendering service on the Mac at port 8937. The Mac processes imported videos, previews and exports. See the project README for installation and dependencies. [Install the Mac bridge](./README.md#install)

| If you see… | Check this |
| --- | --- |
| **Connecting to your Mac** or a bridge error | Run `./install.sh` from the Studio checkout to install or restart the Mac bridge. Allow local network access in your browser, or open the local editor. |
| **No useful hook or banner** | Check the Titles status. Apple Intelligence must be enabled for automatic writing. A silent, dark or ambiguous clip may supply too little evidence. Import a matching `post.md` or enter your own overlay text. |
| **Captions or voice removal unavailable** | Install Whisper and the local audio tools using the README’s instructions and `./install-audio.sh`. |
| **AI fill unavailable** | Set up the optional local inpainting tools with `native/install-fill.sh`. |
| **No default host** | Create your HEART commentary host with `/commentary host` in HEART AI, then import a video again, or pick a custom picture. |
| **Missing sticker or badge** | Check the selected style, trimmed length and layer timing. Scrub near the end for the closing badge. |
| **HEART review unavailable** | Check that the HEART AI helper is running and that Studio has a completed export. The Analyze tab also has a local export review. |

## Finishing timeline

Click **Finishing timeline** or **Layers → All timeline layers → Load shared timeline**. Studio prepares the sequence with your picture corrections, then exposes its shots, hook, banner, host, watermark, subscribe graphics, timed captions and added music as editable layers. Use **All timeline layers** in the main editor to change text, volume, position and timing. Finishing adds compositing, keyframes and per-word styling. Main preview and export use the linked composition. You can also start a standalone Finishing project from browser-playable files.

**Try a hook handoff.** Select the hook, play until the speaker finishes the first sentence, pause, and click **Mark beat / cue**. Drag the right edge of the hook to the marker. Drag the banner to the same marker. Step one frame forward or back, then replay the opening. Change the banner’s **Fade in** to 0.2 seconds for a softer entrance.

| Task | Controls |
| --- | --- |
| Play and trim | **Play / pause** plays the full composition. Click the timeline ruler to seek. Frame stepping uses the selected frame rate. Zoom stretches the ruler. Drag a layer to move it or its right edge to change the duration. Use **Source in** to trim its beginning. |
| Snap to audio | Decodable audio displays a waveform on its layer. Select it and click **Find audio markers** to mark strong attacks. You can also place markers by ear. Snapping aligns clips to markers and other layer edges. Waveform decoding is limited to files up to 80 MB. |
| Stack pictures, captions and audio | Import a video, image, narration, music or sound effect into **Media library**, search its name, and choose **Add at playhead**. Each instance has its own start, duration, source offset, volume and fades. Later visual layers draw in front. Use **Bring forward** to change the order. Import an SRT to create editable timed text layers. |
| Animate an overlay | Set center X/Y, scale, rotation and opacity, then save a motion keyframe. Move the playhead, change the values and save another. **Ease keyframes** softens the movement. Use **Start speed** and **End speed** to ramp playback rate across a layer. Source-in and duration determine which frames are available. |
| Dissolve between shots | Select the incoming visual layer and choose **Cross-dissolve from previous layer**. Studio overlaps the end of the preceding picture with the incoming layer and fades the new picture in. Use the individual gain and fade controls to adjust audio. |
| Record and clean narration | Park the playhead and click **Record narration here**. Allow microphone access, then click **Stop narration**. The take becomes an independent audio layer and library asset. Headphones help keep playback out of the take. **Clean dialogue (rumble + compression)** applies a high-pass filter and a 3:1 compressor. |
| Design a channel title | Add or select text. Change its font, size, fill, outline width and color, shadow, or emphasize a word with the accent color. Choose **Style controls apply to → Emphasized word** to give that word its own font, size, outline, shadow or fill. Save an Anime or Mystery title template to reuse the style, placement, fades and motion keys. |
| Grade and compare shots | Select a visual layer to adjust RGB gains for white balance and the shadow, midtone and highlight controls to shape the tonal curve. View the histogram or luminance waveform. Sample a reference at the playhead, select another shot and click **Match selected shot to reference**. This matches average channel levels. Inspect skin tones and highlights before delivery. |
| Track a mask | Select a video layer, pause on a clear frame, click **Track point in selected video**, then click the subject. Choose a circular cutout or blurred region and adjust the radius. The tracker follows a small image patch through sampled frames. Occlusion and cuts can cause drift, so check playback. |
| Save your work | Give the timeline a **Project name**. Edits and referenced media autosave in this browser. **Save finishing project** also saves the publishing notes. **Duplicate version** makes a separate editable copy. Select a name under **Projects** and click **Open saved project** to switch. Existing single-slot projects appear as **Previous Studio project**. |
| Deliver several versions | **Queue this variant** captures the edit, audio lane settings, publishing notes, framing and frame rate at that moment. Change a hook, queue again, then click **Render queue** to produce both versions. Each result has its own download. |
| Mix or export separate audio | In **Sound and delivery**, select an audio or video layer and assign it to **Voice**, **Music** or **Effects**. Use **mute** to silence a role or **solo** to hear only the selected roles. **Export … WAV** writes that role as a stereo file starting at timeline zero, including its fades, gain and cleaning. Stem export includes the selected role regardless of monitoring mute or solo. Embedded dialogue and effects on the same input track remain together until separated upstream. |
| Adjust a cut by one frame | In the main **Sequence** panel, select the outgoing shot and use **Roll cut −1/+1 frame** to move the cut against the next shot. **Slip shot −1/+1 frame** moves the source window within one shot. Both preserve total sequence duration. Studio checks the available footage at each end. |

Finishing renders the canvas at each requested frame time, mixes audio offline, and sends numbered batches to FFmpeg on your Mac for H.264/AAC encoding. Keep Studio open and the Mac awake until the download appears. Busy hardware can increase render time. Click **Cancel render** to stop. Queued variants include a ZIP with post.md when publishing notes are present.

**Back to Studio** retains Finishing changes. Main-editor adjustments merge into the linked layers. Importing another primary source starts a fresh timeline; reopen named projects from the Finishing library. The main editor’s **Save edits** file still holds its source sequence and relinking instructions. Named Finishing projects store the prepared footage and editable layers in this browser.

### English publishing suggestions and preview placement

The Mac extracts speech and text. HEART AI translates non-English observations and writes English publishing text through HEART. If it is unavailable, retry later or supply your own text. An explicitly imported post.md keeps its original wording.

The monitor opens on an **Edited frame**. Picture changes including Sharpen and Full HD refresh that frame and apply to the export. Full HD changes the output dimensions; the monitor scales it to fit the available space. Crop and removal selection use the original source coordinates.

In **Layers**, select Host, Subscribe sticker, Closing badge, Hook, Banner or Watermark text. Click **Move or rotate on monitor**, drag the label to reposition, or drag its ↻ handle to rotate. Release to render the result. Use the Rotation field for an exact angle. The tool seeks inside the selected overlay’s active interval. Watermark removal uses a rectangular source selection. In **Titles**, each text overlay has independent Bold, Italic and Color settings. In **Finishing timeline**, Shift-drag a selected visual layer on the monitor to rotate it.

After opening Finishing, use either view to change shared layers. Additional Finishing titles, keyframes and edits are retained when the main editor updates its layers.

### Choosing a hook or banner typeface

In **Titles**, each layer has its own **Text style** menu. Choose Classic, Anime, Mystery or Cinzel to use the HEART hook or banner face for that preset. You can also choose an individual bundled face or a font family installed on the connected Mac. Bold, italic and color are separate controls. The font selection travels with saved edits and into Finishing.

Choose **Picture → Whole-video filter** to apply one look from start to finish. To compare looks first, move the playhead to a representative frame and click **Preview filters at playhead**. Select a thumbnail to apply its look across the sequence, including previews and export. Choose **Original** to clear the global filter. You can refresh the gallery at another frame. The gallery includes Teal & Copper, Rose Mist, Forest Green, Desert Dust, Lavender Dusk, Anime Pop, Pastel Bloom, Deep Ocean, Midnight Thriller, Retro Sepia, Faded Print, Graphic Ink and the original Studio looks.

**Picture → Sharpen detail** applies an unsharp mask on export. With **Original** framing, Full HD scales the shorter edge to 1080 pixels and 4K to 2160 while keeping the aspect ratio. Before linking the Finishing timeline, the edited playback proxy fits inside 640 × 640 for speed. Use the exported file to judge detail at full size.


## Face

1. Select a shot in the edit timeline. Pause where the commentator is facing the camera.
2. Open **Face** and click **Find faces at playhead**. If there are several people, click the commentator’s thumbnail.
3. Choose **AI man** or **AI woman**, upload a clear portrait of one person, or open **Describe an AI face**. For a description, choose Man or Woman and click **Generate on this Mac** with the Draw Things HTTP server running.
4. Click **Preview replacement** and play the sample with sound. Check the lips, eyes and face edges before clicking **Apply to selected shot**.
5. Play the edited timeline or export normally. Use **Undo** to reverse the change. When saving a project for later, also download **Save replacement clip for relinking**.

The preview shows up to three seconds at source speed. The applied shot follows your timeline speed and uses the original audio. Studio fits the portrait to the speaker’s facial movements. Hair and clothing come from the source video. A side view, a covered face or a fast turn can interrupt tracking. Studio skips frames when it cannot identify the speaker confidently.

## Trim and check the ending

1. Scrub the main ruler to the first moment you want and choose **Set start here**. Move to the last moment and choose **Set end here**. The hatched sections fall outside the export.
2. Read **Keeping** and **Export length** below the preview. When the closing badge is enabled, the amber stripe and its times show where it appears in the kept video. Edit **Picture → Keep from / Keep until** for exact times.
3. Use **Crop picture edges** only for changing the visible rectangle.

## Start editing while titles load

Import a local video or a public link. The import bar stops when the first frame is ready. **Titles** can still be reading the publishing document or analyzing footage. You can edit the hook, banner, and publishing text immediately. Background suggestions preserve fields you type in, including fields you deliberately clear. If suggestions fail, the Titles panel explains why; the imported video remains editable.

## Review face tracking

Select the shot and commentator in **Face**, then choose **Check tracking throughout shot**. Pink marks on the ruler show frames where Studio could not confidently identify the selected person. Click a **Review** time to see the source shot there. Scrub to a clearer frame, use **Find faces at playhead**, choose the same person, and run the check again. Choose **Preview replacement** before applying. Applying the face also reports gaps automatically. Use Undo before changing the reference for an applied shot. A speaker leaving the picture can produce a valid gap.

## Save and reopen a portable project

In **Picture**, choose **Save project with media** to download a single `.heartstudio` file. It carries your sequence settings, additional clips (including generated face replacements), host, selected portrait, added music, and publishing text. When the Finishing timeline is linked, its layer edits and referenced media travel with it. Large projects can take time and disk space.

Leave **Include original video** checked to reopen on another Mac with Studio. If you uncheck it, import the matching original before reopening the project. A linked Finishing timeline may still include a rendered copy of the edited picture. Choose **Open portable project** beside the main import controls to restore. **Save edits** still produces the smaller settings-only file.

## Check the phone layout and save a cover

- **Phone preview** opens the Finishing composition. Choose **YouTube Shorts** or **Instagram Reels** to see approximate interface areas over your video. Choose **Check overlay placement**, then click a finding to select the layer and jump to the first frame with a potential overlap. Adjust the layer and check again. The guides appear only in Studio; device layouts and animated artwork can vary.
- Open **Thumbnail**, move the playhead, and choose **Edited picture**. Turn **Include added layers** on for active titles, captions, host, watermark, badge and Finishing overlays. Turn it off for just the edited shot, keeping crop, grading and any face replacement applied to the shot. **Source picture** captures the sequence source view before main-editor picture adjustments.
- Click **Capture at playhead**, check the displayed time and image, then click **Download JPEG**. The download uses exactly the captured still. Moving the playhead lets you try another moment without changing the saved still until you capture again.

### Filmstrip, picture changes and export progress

- Import a video to see **Filmstrip → Whole sequence** above the ruler. Click a thumbnail to seek. Choose **Consecutive frames** for a closer look around the playhead, then use **Previous frames** and **Next frames** to move through the sequence twelve frames at a time. The strip shows the assembled shot pictures. Use the monitor to check final filters and overlays.
- Whole-video Picture controls such as **Grade**, **Sharpen**, **Format**, and **Resolution** apply when changed. A still monitor refreshes at the playhead. If the monitor is showing a video, Studio rebuilds the edited preview from the displayed moment and resumes it if it was playing. A previously downloaded MP4 keeps its original settings; export again to save changes.
- **Export MP4** shows its progress under the edit timeline. Encoding reports a percentage when timing is available. Preparing footage, mixing audio, and packaging publishing notes show the current stage. **MP4 ready · 100%** means the download is ready.

### Long video to Shorts

1. Open **Shorts**. Paste one public YouTube video or Instagram Reel link, or import a local video and leave the link empty. Link import uses the existing one-hour and 1 GB limits and requires access to the public video.
2. Set **Seconds per Short** (1–180, within the source duration), the number of suggestions (1–5), and framing. **9:16 fill** crops the sides. **9:16 fit (blurred background)** preserves the full picture with a moving backdrop. Plain **9:16 fit** uses black padding.
3. Choose **One continuous passage** for commentary or a story that needs context. **Combine highlights** can assemble moments from different parts of the video in source order. Click **Analyze and suggest Shorts**. Studio uses scene changes, sampled visuals, available speech and quiet intervals. Local AI can rank passages when available. Timing-based proposals are labeled. Short sources may yield fewer distinct suggestions.
4. Choose a proposal and click **Preview shot** to hear and see a source range. Edit **From** and **To** in original-video seconds. Use **Earlier**, **Later**, **Remove**, or **Add source range** to change the sequence. The total must match the requested duration. For example, a 20-second Short could use 12–20 s followed by 75–87 s. Encoded cuts follow the source frame rate.
5. Click **Open Short in editor**. Studio creates ordinary timeline shots. Use **Picture**, **Titles**, **Sound**, **Face**, **Brand**, **Thumbnail**, or the Finishing timeline, then **Export MP4**. The first time you open a new cut, Studio prepares publishing suggestions from that cut in the background.
6. Return to **Shorts** to open another proposal, **Duplicate proposal** to try another cut, or **Return to original timeline**. Switching proposals keeps each opened edit during this session. Save each finished edit as a portable project to reopen later. Importing a new source or reloading clears the proposal list.

### Turn a logo into a watermark

Import a clip, then open **Brand → Logo watermark**. Choose a PNG, JPEG or WebP under **Upload and save logo**. Studio converts it to translucent white, adds it to the edit, and saves it in the local Studio **watermarks/** folder. Choose a file under **Saved logos** and click **Use saved logo**. After adding PNG, JPEG or WebP files in Finder, click **Refresh folder**. The **Image watermark** row starts with the full trimmed video. Move the left slider to set when the logo appears and the right slider to set when it disappears. Click the row to see the logo at its start in Brand. Timing belongs to the current edit. Move both sliders to their outer ends to restore the full trim. For an opaque logo on a flat background, tick **Remove a solid background** before uploading.

Drag the logo on the edited preview to move it, or drag its corner handle to resize. **Position on preview** brings the handles back after playback. Release to remember the placement for the next video. The percentage shows completed stages from conversion and saving to loading the edited frame. Brand uses one frame for the preview. White marks can blend into white footage. Check a dark frame or raise the opacity. Use the horizontal position, vertical position, size and opacity sliders in **Brand**. Release a slider to update the edited preview. Studio remembers the placement for that logo. On another video, choose it under **Saved logos** and click **Use saved logo**. **Remove from this edit** keeps the logo in your library. Placement preferences are saved in this browser. The image files stay on this Mac. Portable projects include their applied logo.

### Multiple hooks and banners

Open **Titles** and use **Add hook** or **Add banner** for up to 12 of each. Each group shares its font, color, size and position. Set **Total hook duration** for the entire opening. Banners share the time after the hooks. The timeline sliders adjust each group’s range.

Leave **Switch at (s)** blank to divide the time evenly. To choose an exact switch, enter its time on the edit timeline. For example, set the hook duration to 4 seconds and add a second hook at 2 seconds. Add a second banner at 10 seconds to switch from the first banner at 10 seconds. Blank text is skipped.

Choose **Slide left**, **Rise** or **Cut**. Click **Preview next switch** to play the next change within a group. Save the project to keep the text and timing.

## Script — real footage and facts

1. Open **Script** and keep **Real footage & facts** selected. Enter a public topic and select 30, 40, 50 or 60 seconds. Each clip lasts 10 seconds. Use **Find public footage and articles** to see public Instagram Reels, Shorts and readable articles. Search prioritizes topic matches, then known views and recency. Counts and dates can be missing. Results are a sample, not a platform-wide popularity ranking.
2. Choose **Upload reference video** for MP4, MOV, M4V, MKV or WebM, paste a public Instagram Reel or YouTube URL into **Reference video link**, or pick **Use as reference** from the results. A pasted link takes precedence when you click **Research and write with HEART**. An upload or link is a separate temporary reference. It leaves your current timeline alone. **Clear reference and use editor original** switches back. Save the current project before opening real cuts. Pick a start time in the original or let Studio find a continuous passage. It needs enough original footage for the whole script. Add up to four public HTTPS articles under **Additional public sources** if needed.
3. Click **Research and write with HEART**. Without footage this first finds candidates. With footage it checks sampled frames, visible text, cuts, audio and available speech. Each scene needs visual evidence. HEART writes from these observations and readable web articles. Studio checks quoted passages from two different sites per clip, then HEART reviews the draft. If evidence is weak, change the passage or sources and try again. Different sites can repeat the same mistake. Always inspect the linked evidence and footage before posting.

**Open real cuts in Sequence** replaces the shot order with the cited ranges from the original. It keeps the original audio. Add narration and presenter overlays separately. Prior edits to shot order are not analysis inputs. A source link does not grant reuse rights.

**AI recreation from evidence** uses the same checks and labels the prompts as recreations. Generated imagery can differ from the original. Use the separate checkbox for a commentator in a corner or split screen. Presenter gestures are production directions. Each clip includes a performance cue, dialogue and original timestamps. Edit the opening hook or final question under **Edit clip**. Edits after review are marked. Download the Markdown script to keep source links, excerpts and original ranges.

**Privacy and processing** — The public topic goes to search providers. Mac media tools sample frames, read text and transcribe speech. HEART uses **Reports — writers** for public scripts, hooks, banners and commentary, **Shorts — checkers** for script verification, and the cloud entries in **Reading pictures** for sampled public frames. Change their order in HEART settings. Missing or invalid responses can trigger the next configured provider. Studio rejects an unsupported draft. A public YouTube check can additionally send the video ID and times to Gemini. Keep both helpers running.

**Import settings** — For a public upload, tick **My next import is public** before importing, or **My next reference is public** for the Script tab. This permits cloud analysis of public frame samples, text and speech. Each checkbox applies to one import. Links reported public by the downloader also qualify. Keep private uploads unchecked. Private media uses HEART’s Apple Private Cloud writer with extracted observations, without a local writing fallback. Mixed or exported edits and private publishing documents stay on the private route.

## Commentary — keep the original and add a presenter

1. Import your original file or paste a link in **Import from a link**. Open **Commentary**. It uses the original source before editing. Set the start and end in seconds, or keep the full video (up to one hour).
2. Select **Write commentary with HEART**. Check each spoken line against the footage. Edit the voice and appearance description and each line. The word counter helps you fit the available time. A partial final interval gets less dialogue.
3. Copy each presenter prompt, or download them together as Markdown. Generate one **10-second talking presenter video with voice** per prompt in your video generator. Keep the face centred. Studio will crop the lower picture to 9:8.
4. Select **Add presenter videos** and use **Earlier** or **Later** to line them up. You can use clips you already have without generating a script. The first clip starts at your selected start, then a new one appears every 10 seconds. The last stops at the end of the selected range. Studio does not loop missing dialogue.
5. Set **Original sound** to 0% for presenter only, or keep 15% for quieter background sound. **Build split-screen preview** creates a 1080 × 1920 MP4. The original fits in the top half with padding when needed. The presenter fills the bottom half. Preview and download the MP4, or save your project before choosing **Open result in editor**. The result is one combined video. Keep the original files for later adjustments.


### Assemble externally generated clips

1. Use **Add video parts** to pick the first generated clip. With the commentator enabled, pause on a clear frame, tap **Capture current frame**, drag around the face and shoulders and tap **Save crop as PNG**. Attach this picture when generating each later part. Use a browser-playable MP4 for frame capture.
2. Add the other files, check **Earlier** and **Later**, then **Join parts in edit timeline**. Save your existing project first. Studio joins the actual clips in order, preserving audio and separate editable shots. If the generator made a part too long, trim it in **Sequence**. Preview and export as usual. Download your script before closing the tab.
