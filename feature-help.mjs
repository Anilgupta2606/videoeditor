// Put one explanation beside each group of related controls.
const features = [
  ['shortAnalyze','Find Shorts','Enter how many seconds to keep. Studio checks the original video for speech and visual changes. Review the suggested source times before opening a Short.'],
  ['shortOpen','Edit this Short','The selected ranges play in the order shown. Open your Short to add filters, captions or branding, then export an MP4.'],
  ['filmScale','Timeline frames','Whole sequence shows pictures from across the edit. Consecutive frames shows neighboring pictures one frame apart. Click one to see that moment.'],
  ['thumbnail','Capture a cover','Move the time marker, choose whether to show your layers, then click Capture. Download JPEG saves the picture you see here.'],
  ['markIn','Keep part of the video','Move the marker to the first second you want to keep and set the start. Move it again and set the end. The striped parts are left out.'],
  ['savePortable','Take your edit with you','Save one file with your video, editing choices and extra clips. Open it with Open portable project.'],
  ['faceScan','Check face tracking','Studio checks each frame. Click a marked time to see where the speaker turned away or the match was uncertain.'],
  ['phoneReview','Check the phone layout','See where app buttons and captions might cover your video. Click a warning to visit that moment.'],
  ['faceFind','Pick a speaker','Pause on a clear view of the speaker. Click Find faces, then click their picture. Studio looks for that same face throughout the selected shot.'],
  ['facePreview','Try a new face','Choose a face and play the short sample with sound. When you like it, click Apply to selected shot. You can undo the change.'],
  ['videoURL','Import a link','Paste a public Reel or YouTube link, then choose Import link. Keep the Studio bridge running on your Mac while it brings the clip into your workspace.'],
  ['finish','Finishing timeline','Open this when you want to edit each part on its own track. You can put one picture over another, make words move, or save several versions.'],
  ['export','Export MP4','Make a new video with your edits. Keep your Mac awake while it works. When it finishes, use the download link to keep the video and its posting notes.'],
  ['position','Playhead','This marker shows which moment you are looking at. Slide it to a new spot before you split a shot, place a title, or preview a change.'],
  ['compare','Compare and preview','Compare shows the original and edited picture at the same moment. Play edited preview makes a short moving sample, starting where you placed the marker.'],
  ['trimIn','Trim','Start and End tell Studio which seconds to keep. To skip the first two seconds, enter 2 for Start. Leave End empty to keep the rest.'],
  ['shotCrop','Crop shot edges','Click a shot in the timeline, then draw a box around the part to keep. Studio fits that part inside the video frame for this shot. Choose Clear shot crop to undo the crop.'],
  ['framing','Frame and crop','Fit keeps the whole picture. Choose the blurred background option to fill the empty space with soft colors from the video. Fill cuts off the edges so the picture fills a tall screen. Draw crop lets you choose the part to keep.'],
  ['smartCrop','Follow the subject','With vertical fill selected, Studio can move the crop to follow the subject. If it follows the wrong thing, pause there, choose Set subject at playhead and click the subject.'],
  ['resolution','Resolution','Choose how many pixels go into your finished video. Full HD or 4K can make a small clip larger. Compare the edited frame to see how clear it looks.'],
  ['grade','Color filters','A grade changes the look of the whole edit. Try Warm for more golden colors or Cool for more blue. Pick Original to return to the starting look.'],
  ['sharpen','Sharpen detail','Turn this on to make edges stand out. Compare the same frame before and after. If hair or lettering looks rough, switch it off.'],
  ['saveEdit','Save and reopen edits','Save edits keeps your editing choices in a project file. Open it later and reconnect the original clips if Studio asks for them. Export MP4 makes the video you can watch.'],
  ['shotList','Arrange shots','Choose a shot before you change it. Split cuts it in two at the marker. Earlier and Later move it in the sequence. Delete removes it from this edit.'],
  ['coldAt','Change the opening','Move to the moment you want people to see first. This takes the next two seconds and moves them to the front of the video.'],
  ['insertMode','Add another video','Insert joins the new clip after the selected shot. Cover shows the new picture while the sound from the selected shot keeps playing.'],
  ['shotSpeed','Shot timing','Source in and out choose which seconds of the original clip to use. Speed 2 plays twice as fast. Speed 0.5 plays at half speed. Click Apply shot settings.'],
  ['shotZoomIn','Shot zoom','Set where the zoom starts and ends. For a slow push closer, start at 1 and end at 1.5. X moves the center sideways and Y moves it up or down. Apply the shot settings.'],
  ['shotExposure','Shot color','Exposure makes this shot lighter or darker. Temperature shifts blue or gold. Saturation changes how strong the colors look. Use Apply shot settings to keep your changes.'],
  ['shotMusicGain','Shot sound and fades','Gain changes volume. A fade brings sound in or lets it go gently. Source fades affect the clip sound and music fades affect the added song. Apply the shot settings to hear them.'],
  ['rollBack','Roll or slip a cut','Roll gives one shot a frame from its neighbor. Slip shows a slightly earlier or later piece of the same clip. Both keep the total length of the edit.'],
  ['versionSlot','Try another opening','Save your current cut in a named slot before trying a different opening. Open a saved slot to preview that version again.'],
  ['recoverCut','Recover an edit','Use this to reopen editing choices that Studio saved in this browser. If a clip is missing, select its original file when Studio asks.'],
  ['readSpeech','Transcript','Select a shot and ask Studio to write down the words it hears. Each line has a time. Play a line to check it before you change its words or cut its video.'],
  ['removeCue','Cut using speech','Remove from sequence cuts out the part of the video covered by this line. Delete caption only hides its words and keeps the picture and sound.'],
  ['shortPause','Shorten a pause','Pick a detected gap in the speech. This leaves a short breath of about a fifth of a second and cuts the rest of the pause.'],
  ['cueText','Edit captions','Choose a line, fix its spelling or change when it appears, then save the cue. Split makes two captions so you can time the words separately.'],
  ['cueLanguage','Translate captions','Enter the language you want for the second line and choose Translate captions. Read through the result and fix any names or words it misheard.'],
  ['dictWords','Channel dictionary','Teach Studio how to spell names for this channel. Put one correction on each line, like Gokoo = Goku, then apply the corrections.'],
  ['downloadSrt','Subtitle file','Download the words and their show times as an SRT file. You can upload it as a subtitle track or open it in another editor.'],
  ['layerName','Overlay placement','Pick the item you want to move, such as the host or sticker. From and Until set when it appears. Place it on the monitor or enter its position and rotation, then apply.'],
  ['loadShared','Shared timeline','Load the layers from your edit. Pick one to adjust its words, position, volume or timing where available. Apply the change to keep it.'],
  ['suggest','Title suggestions','Import your clip first. Studio uses clues from the footage to suggest pairs of opening hooks and banners. Pick a pair, then change the words to sound like you.'],
  ['hook','Opening hook','Write the first thing you want viewers to read. Turn on Use hook and set how many seconds it should stay. Place it in the preview to move or resize it.'],
  ['banner','Banner','Write the message that stays after the hook. Turn on Use banner. If the hook is off, the banner can start right away. Pick its font, color and size, then place it in the preview.'],
  ['brandChannel','Channel branding','Choose your channel and save the look you want to reuse. Next time, choose the same channel and apply its saved branding.'],
  ['subscribeStyle','Like and subscribe','Sticker shows an animated reminder in clips at least 9 seconds long. Closing badge appears at the end of the trimmed video, even on short cuts. Choose Both to use both when the clip is long enough.'],
  ['useDefaultHost','Host picture','Use your HEART host picture or choose your own picture or clip. Choose its starting corner, then use Layers or the preview to move it.'],
  ['watermark','Add a watermark','Type your channel name to put it over the picture. Lower opacity makes it easier to see through. You can move it or change its timing in Layers.'],
  ['applyArea','Remove a watermark','Pause where the mark is clear. Draw a box around just the mark, set when it appears and apply the area. Preview a moving part to check the result.'],
  ['aiFill','Fill the marked area','When installed on your Mac, AI fill guesses what belongs behind the mark. It can make mistakes on moving objects, so watch a preview before exporting.'],
  ['meterTrack','Measure sound','Choose the sound you want to check and show its waveform. Tall peaks are loud moments. Play those moments before changing the volume or adding fades.'],
  ['captions','Show spoken words','Turn this on to put the original speech on screen, even if you replace the sound. Choose the caption engine, look and position, then preview a spoken line.'],
  ['muteVoice','Mute or remove a voice','Mute original audio turns off all the old sound. Remove voice tries to keep the background while taking out speech. Listen before you export.'],
  ['music','Add or replace music','Choose a song file. Replace switches off the old sound. To hear both, keep Replace off and set the music volume. Ducking makes the song quieter while someone talks.'],
  ['market','Chart music ideas','Choose a country and ask for a chart song. This suggests music people are listening to there. To use a song, add an audio file you have permission to use.'],
  ['inspectSource','Analyze and review','Analyze the imported clip to find changes of scene, speech and quiet spots. Review last export checks what viewers will actually see after your edits.'],
  ['short','Make a Short','Move to the moment where your Short should start. This switches to a tall frame and selects up to 180 seconds. Check the crop before exporting.'],
  ['postDraft','Publishing notes','Choose a channel and draft a title, description and tags from the footage. Edit the words, then copy them or save post.md for your upload.'],
  ['review','Review with HEART','Export your video first. HEART uses samples of the finished edit to suggest improvements you can consider before uploading.'],
  ['projectName','Finishing projects','Give this edit a name and save it in this browser. Duplicate version makes a separate copy so you can try another idea and keep the first one.'],
  ['fps','Frame rate and zoom','Frame rate is the number of pictures played each second. Step one frame to inspect a cut. Timeline zoom spreads those frames farther apart on screen.'],
  ['snap','Markers and snapping','Mark a beat or find loud beats in the audio. When Snap is on, moving a clip near a marker or another clip edge makes them line up.'],
  ['files','Media library','Add files to your library, select one and choose Add at playhead. You can use the same file more than once, at different times.'],
  ['record','Record narration','Pause where your voice should begin. Start recording, allow the microphone, speak, then stop. The recording gets its own layer so you can move or trim it.'],
  ['srt','Import subtitles','Choose an SRT subtitle file. Studio turns each line into text with a start and end time that you can change on the timeline.'],
  ['selected','Edit a layer','Choose the picture, words or sound you want to change. A layer is one piece of the video. Bring forward puts its picture in front of other layers.'],
  ['key','Animate with keyframes','Set where a layer should be and save a keyframe. Move to a later moment, move the layer and save again. Studio fills in the movement between those two points.'],
  ['dissolve','Cross-dissolve','Choose the incoming picture. This overlaps it with the previous picture and slowly fades it in so the change looks softer.'],
  ['words','Style a title','Write the words you want on screen. Pick the whole title or one emphasized word, then change its font and color. Save the style as a template to use again.'],
  ['ref','Match shot colors','Pause on a shot with the colors you like and sample it. Select the shot you want to change and choose Match. Check faces and bright areas afterward.'],
  ['scopeMode','Read picture brightness','A histogram counts how much of the picture is dark or bright. A waveform also shows where those levels sit across the picture. Use them while adjusting the shot.'],
  ['mask','Masks and tracking','A mask affects just part of the picture. Choose a circle or blur, pause on the subject, start tracking and click it. Play back to see if the mask follows.'],
  ['audioRole','Mix sound by role','Choose Voice, Music or Effects for the selected sound. Mute silences one group. Solo lets you hear that group alone. Export WAV saves its sound separately.'],
  ['normalize','Even out loudness','Turn this on to move the finished mix toward a consistent listening level. Listen again to check that music and speech still sound balanced.'],
  ['format','Output presets','Choose the shape of the finished video. Give the setup a name and save the preset if you want to use these output settings again.'],
  ['queue','Render several versions','Queue keeps a snapshot of the current edit. Change something and queue another version if you like. Render queue makes the videos. Keep Studio open until the downloads appear.']
];

let active, pinned = false, closeTimer;
const note = document.createElement('div');
note.className = 'feature-note';
note.id = 'studio-feature-help';
note.setAttribute('role', 'tooltip');
note.hidden = true;
document.body.append(note);

function closeNote() {
  clearTimeout(closeTimer);
  active?.removeAttribute('aria-describedby');
  active = null;
  pinned = false;
  note.hidden = true;
}
function positionNote() {
  if (!active) return;
  const r = active.getBoundingClientRect();
  const w = document.documentElement.clientWidth, h = window.innerHeight;
  if (!r.width || r.bottom < 0 || r.top > h) return closeNote();
  note.style.left = Math.max(8, Math.min(r.left, w - note.offsetWidth - 8)) + 'px';
  const below = r.bottom + note.offsetHeight + 6 <= h;
  note.style.top = Math.max(8, below ? r.bottom + 4 : r.top - note.offsetHeight - 4) + 'px';
}
function openNote(icon, text) {
  if (active !== icon) closeNote();
  clearTimeout(closeTimer);
  active = icon;
  note.textContent = text;
  note.hidden = false;
  icon.setAttribute('aria-describedby', note.id);
  positionNote();
}
function leave() {
  if (!pinned) closeTimer = setTimeout(closeNote, 180);
}
for (const [id, name, text] of features) {
  const control = document.getElementById(id);
  if (!control) continue;
  // A separate focus target also works beside controls disabled until import.
  const icon = document.createElement('span');
  icon.className = 'feature-info';
  icon.tabIndex = 0;
  icon.setAttribute('role', 'button');
  icon.setAttribute('aria-label', 'Help for ' + name);
  icon.textContent = 'ⓘ';
  const target = control.closest('label') || control;
  const group = document.createElement('span');
  group.className = 'feature-line';
  target.before(group);
  group.append(target, icon);
  icon.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') openNote(icon, text); });
  icon.addEventListener('pointerleave', leave);
  icon.addEventListener('focus', () => {
    icon.scrollIntoView({block:'nearest', inline:'nearest'});
    openNote(icon, text);
  });
  icon.addEventListener('blur', closeNote);
  icon.addEventListener('click', () => {
    if (pinned && active === icon) return closeNote();
    openNote(icon, text);
    pinned = true;
  });
  icon.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); icon.click(); }
  });
}
note.addEventListener('pointerenter', () => clearTimeout(closeTimer));
note.addEventListener('pointerleave', leave);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && active) { e.preventDefault(); closeNote(); } });
document.addEventListener('pointerdown', e => { if (active && e.target !== active && e.target !== note) closeNote(); });
window.addEventListener('resize', positionNote);
document.addEventListener('scroll', positionNote, true);
