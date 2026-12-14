export const roles=['Voice','Music','Effects'];
export function audible(l,lanes){
  const role=l.role||'Voice';
  return !lanes[role].mute && (!roles.some(r=>lanes[r].solo)||lanes[role].solo);
}
export function newLanes(){return Object.fromEntries(roles.map(r=>[r,{mute:false,solo:false}]));}

function wave(buffer){
  const samples=buffer.length,channels=buffer.numberOfChannels;
  const header=new DataView(new ArrayBuffer(44));
  const tag=(at,s)=>[...s].forEach((c,i)=>header.setUint8(at+i,c.charCodeAt(0)));
  const u32=(i,n)=>header.setUint32(i,n,true),u16=(i,n)=>header.setUint16(i,n,true);
  tag(0,'RIFF');u32(4,36+2*samples*channels);tag(8,'WAVE');tag(12,'fmt ');u32(16,16);u16(20,1);u16(22,channels);u32(24,buffer.sampleRate);u32(28,buffer.sampleRate*channels*2);u16(32,channels*2);u16(34,16);tag(36,'data');u32(40,2*samples*channels);
  const pcm=new Int16Array(samples*channels);
  for(let c=0;c<channels;c++){const data=buffer.getChannelData(c);for(let i=0;i<samples;i++)pcm[i*channels+c]=Math.round(Math.max(-1,Math.min(1,data[i]))*32767);}
  const blob=new Blob([header,pcm],{type:'audio/wav'});
  blob.silent=!pcm.some(sample=>sample!==0);
  return blob;
}
export async function mixWave(layers,lanes,seconds,decode,role,from=0){
  const rate=48000,context=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate);
  for(const l of layers){
    if(!['video','audio'].includes(l.kind)||!l.gain||(!role&&!audible(l,lanes))||(role&&(l.role||'Voice')!==role))continue;
    const begin=Math.max(0,from-l.at),end=Math.min(l.length,from+seconds-l.at);
    if(end<=begin)continue;
    const at=l.at+begin-from,stop=l.at+end-from;
    const offset=l.offset+l.speed*begin+(l.endSpeed-l.speed)*begin**2/(2*l.length);
    const buffer=await decode(l);if(!buffer||offset>=buffer.duration)continue;
    const source=context.createBufferSource();source.buffer=buffer;
    const speed=t=>l.speed+(l.endSpeed-l.speed)*t/l.length;
    source.playbackRate.setValueAtTime(speed(begin),at);source.playbackRate.linearRampToValueAtTime(speed(end),stop);
    const gain=context.createGain(),hp=context.createBiquadFilter(),comp=context.createDynamicsCompressor();
    hp.type='highpass';hp.frequency.value=l.clean?90:12;comp.threshold.value=-18;comp.ratio.value=l.clean?3:1;
    source.connect(hp).connect(comp).connect(gain).connect(context.destination);
    const env=t=>l.gain*Math.max(0,Math.min(1,l.fade?t/l.fade:1,l.out?(l.length-t)/l.out:1));
    gain.gain.setValueAtTime(env(begin),at);
    for(const t of [...new Set([l.fade,l.length-l.out,l.fade&&l.out?l.length*l.fade/(l.fade+l.out):0,end])].filter(t=>t>begin&&t<=end).sort((a,b)=>a-b))gain.gain.linearRampToValueAtTime(env(t),l.at+t-from);
    source.start(at,offset);source.stop(stop);
  }
  return wave(await context.startRendering());
}
