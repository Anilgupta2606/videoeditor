import {youtubeID} from './youtube.mjs';

export function importLink(text){
  const message='Paste a public Instagram Reel, YouTube video, or YouTube Short link.';
  let url;
  try{ url=new URL(text); }catch{ throw Error(message); }
  if(url.protocol!=='https:' || url.username || url.password || url.port) throw Error(message);
  if(['instagram.com','www.instagram.com','m.instagram.com'].includes(url.hostname)){
    const match=/^\/(?:[A-Za-z0-9_.]+\/)?reels?\/([\w-]{5,32})\/?$/.exec(url.pathname);
    if(!match) throw Error(message);
    return {platform:'Instagram',name:'Instagram Reel '+match[1],url:'https://www.instagram.com/reel/'+match[1]+'/'};
  }
  try{
    const id=youtubeID(text);
    return {platform:'YouTube',name:'YouTube '+id,url:'https://www.youtube.com/watch?v='+id};
  }catch{ throw Error(message); }
}
