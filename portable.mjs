// Header and media are separate Blob parts so large videos can be sliced without decoding them.
const magic='HEARTST1';
export function packStudio(project,files){
  const entries=files.map(([key,file])=>({key,name:file.name,type:file.type,size:file.size,modified:file.lastModified}));
  const header=new TextEncoder().encode(JSON.stringify({project,entries}));
  if(header.length>32*1024*1024)throw Error('Project metadata is too large.');
  const size=new DataView(new ArrayBuffer(4));size.setUint32(0,header.length);
  return new Blob([magic,size,header,...files.map(([,file])=>file)]);
}
export async function unpackStudio(blob){
  const prefix=await blob.slice(0,12).arrayBuffer();
  if(prefix.byteLength!==12||new TextDecoder().decode(prefix.slice(0,8))!==magic)throw Error('Choose a HEART Studio media project.');
  const n=new DataView(prefix).getUint32(8);let offset=12+n;
  if(n>32*1024*1024||offset>blob.size)throw Error('Invalid project header.');
  const {project,entries}=JSON.parse(await blob.slice(12,offset).text());
  if(project?.doc?.version!==2||!Array.isArray(entries))throw Error('Unsupported project format.');
  const files=new Map();
  for(const e of entries){
    if(typeof e.key!=='string'||typeof e.name!=='string'||files.has(e.key)||!Number.isSafeInteger(e.size)||e.size<0||e.size>blob.size-offset)throw Error('Damaged media entry.');
    files.set(e.key,new File([blob.slice(offset,offset+e.size)],e.name,{type:e.type,lastModified:e.modified}));offset+=e.size;
  }
  if(offset!==blob.size)throw Error('Incomplete media project.');
  return {project,files};
}
