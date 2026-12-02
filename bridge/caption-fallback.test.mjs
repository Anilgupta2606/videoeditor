import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {prepareAudio} from './audio.mjs';

const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
test('failed HEART timing continues to Studio captions and cancellation still stops', {skip:!ff},async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-caption-test-')),previous=process.env.HEART_AI_DIR;
  try{
    process.env.HEART_AI_DIR=dir;
    fs.mkdirSync(path.join(dir,'cli'));
    fs.writeFileSync(path.join(dir,'cli/reel.mjs'),'export function heardWords(){throw Error("Timing engine unavailable")}');
    const source=path.join(dir,'clip.mp4');
    execFileSync(ff,['-v','error','-f','lavfi','-i','sine=duration=0.2','-c:a','aac',source]);
    fs.mkdirSync(source+'.audio');
    fs.writeFileSync(path.join(source+'.audio','speech.srt'),'1\n00:00:00,000 --> 00:00:00,150\nHello');
    const root=fileURLToPath(new URL('..',import.meta.url)),progress=path.join(dir,'progress');
    const session={dir},edit={source};
    await prepareAudio(root,session,edit,{captions:true},progress);
    assert.equal(session.captionSource,'Studio plain captions');
    assert.ok(edit.captionFile.endsWith('speech.srt'));
    await assert.rejects(prepareAudio(root,{dir,cancelled:true},{source},{captions:true},progress),/Cancelled/);
  }finally{
    if(previous===undefined)delete process.env.HEART_AI_DIR;else process.env.HEART_AI_DIR=previous;
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
