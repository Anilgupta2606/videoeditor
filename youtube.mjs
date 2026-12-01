export function youtubeID(text){
  const url=new URL(text);
  if(url.protocol!=='https:' || url.username || url.password || url.port)throw Error('Enter a public YouTube video or Short link.');
  let id='';
  if(url.hostname==='youtu.be')id=url.pathname.slice(1);
  else if(['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname))
    id=url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/shorts\/([\w-]+)\/?$/)?.[1];
  if(!/^[\w-]{11}$/.test(id || ''))throw Error('Enter a public YouTube video or Short link.');
  return id;
}
