// Convert color to a white ink mask. Keep edge alpha and a little of the original shading.
export function watermarkPixels(data,width,height,clearBackground=false){
  const background=data.slice(0,4);
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=4*(y*width+x),r=data[i],g=data[i+1],b=data[i+2];
    const distance=Math.max(Math.abs(r-background[0]),Math.abs(g-background[1]),Math.abs(b-background[2]));
    const mask=clearBackground&&background[3]>245?Math.min(1,Math.max(0,(distance-12)/32)):1;
    data[i+3]=Math.round(data[i+3]*mask*(.70+.30*(.2126*r+.7152*g+.0722*b)/255));
    data[i]=data[i+1]=data[i+2]=255;
    if(data[i+3]){
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
  }
  if(right<left)throw Error('The watermark is empty. Try keeping the background or choosing another logo.');
  return {left,top,width:right-left+1,height:bottom-top+1};
}

export async function logoWatermark(file,clearBackground){
  const image=await createImageBitmap(file);
  const scale=Math.min(1,1536/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});
  try{context.drawImage(image,0,0,canvas.width,canvas.height);}finally{image.close();}
  const pixels=context.getImageData(0,0,canvas.width,canvas.height);
  // A pre-made translucent white PNG already carries its own opacity.
  let peak=0,white=true;
  for(let i=0;i<pixels.data.length;i+=4){
    if(!pixels.data[i+3])continue;
    peak=Math.max(peak,pixels.data[i+3]);
    if(Math.min(pixels.data[i],pixels.data[i+1],pixels.data[i+2])<245)white=false;
  }
  if(white&&peak>0&&peak<255){
    for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]*=255/peak;
  }
  const bounds=watermarkPixels(pixels.data,canvas.width,canvas.height,clearBackground);
  canvas.width=bounds.width;canvas.height=bounds.height;
  context.putImageData(pixels,-bounds.left,-bounds.top);
  const png=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Could not create watermark.')),'image/png'));
  return new File([png],file.name.replace(/\.[^.]+$/,'')+' watermark.png',{type:'image/png'});
}
