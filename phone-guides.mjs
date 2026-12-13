// Approximate phone UI regions in normalized video coordinates.
export const phoneZones={
  youtube:[[0,0,1,.085],[.84,.34,.16,.51],[0,.82,1,.18]],
  instagram:[[0,0,1,.10],[.85,.36,.15,.50],[0,.80,1,.20]]
};
export function touchesGuide(bounds,platform){
  return (phoneZones[platform]||[]).some(([x,y,w,h])=>bounds.right>x&&bounds.left<x+w&&bounds.bottom>y&&bounds.top<y+h);
}
