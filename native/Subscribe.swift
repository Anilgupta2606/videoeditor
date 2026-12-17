import Foundation

enum SubscribeOverlay {
    static func append(style:String,stickerScale:Double,badgeScale:Double,layers:[String:LayerRange]?,trim:Double,total:Double,offset:Double,length:Double,width:Int,height:Int,folder:URL,
                       args:inout [String],graph:inout String,video:inout String,next:inout Int) throws {
        guard ["brandvideo","copyshort","both","sticker"].contains(style),total>0 else{return}
        let unit=Double(min(width,height))/1080
        func place(_ key:String,asset:String,defaultStart:Double,defaultEnd:Double,referenceWidth:Int,defaultY:Double) throws {
            let layer=layers?[key]
            let begin=(layer.map{$0.start-trim} ?? defaultStart)-offset
            let end=(layer.map{$0.end-trim} ?? defaultEnd)-offset
            guard begin<length,end>0,end>begin else{return}
            guard let url=Bundle.main.url(forResource:asset,withExtension:"png") else {
                throw StudioError("Missing subscribe artwork. Rebuild the Studio helper.")
            }
            args += ["-i",url.path]
            let scaled=max(2,Int(Double(referenceWidth)*unit*badgeScale))
            let x="(W-w)*\(layer?.x ?? 0.5)"
            let y="(H-h)*\(layer?.y ?? defaultY)"
            let fade=min(0.22,(end-begin)/3)
            // Repeat the scaled frame in memory so the PNG is decoded only once.
            let clock=max(0,-begin)
            graph+=";[\(next):v]format=rgba,scale=\(scaled):-2,loop=loop=-1:size=1:start=0,setpts=N/(25*TB)+\(clock)/TB"
            graph+=",fade=t=in:st=\(max(0,begin)):d=\(fade):alpha=1,fade=t=out:st=\(end+clock-fade):d=\(fade):alpha=1"
            graph+=",setpts=PTS-\(clock)/TB\(layer?.rotateFilter ?? "")[cta_\(key)]"
            graph+=";"+video+"[cta_\(key)]overlay=x='\(x)':y='\(y)':enable='gte(t,\(begin))*lt(t,\(end))'[with_\(key)]"
            video="[with_\(key)]";next+=1
        }
        let k=unit*stickerScale
        func input(_ file:URL)->String {
            args += ["-loop","1","-framerate","30","-i",file.path]
            next+=1
            return "[\(next-1):v]"
        }
        func intersects(_ start:Double,_ end:Double)->Bool {offset<end && offset+length>start}
        if ["brandvideo","both","sticker"].contains(style),total>=9 {
            let long=total>90
            let start=long ? max(30,min(total*0.3,total-20)) : max(3,min(total*0.62,total-4.7))
            let layer=layers?["sticker"]
            let a=(layer.map{$0.start-trim} ?? ((start*100).rounded()/100))-offset,b=layer.map{$0.end-trim-offset-0.4} ?? (a+(long ? 3.5:2.8))
            if intersects(a+offset,b+offset+0.4) {
                guard let sticker=Bundle.main.url(forResource:"subscribe",withExtension:"png"),
                      let thumb=Bundle.main.url(forResource:"thumb",withExtension:"png") else {
                    throw StudioError("Missing subscribe artwork. Rebuild the Studio helper.")
                }
                let stickerIn=input(sticker),thumbIn=input(thumb)
                let enter="clip((t-(\(a)))/0.45,0,1)",leave="clip((t-(\(b)))/0.35,0,1)"
                let pillWidth=max(2,Int(940*k))
                let anchor=layer.map{"(W-\(pillWidth))*\($0.x)"} ?? "(W-\(pillWidth))/2+\(26*k)"
                let thumbX=45+min(95,max(0,stickerScale-1)*380)
                let center=stickerScale>1 ? "clip(\(anchor),\((93-thumbX)*k),W-\(810*k))" : anchor
                let x="\(center)+(W/2+\(pillWidth)/2)*(0-2.70158*pow(\(enter)-1,3)-1.70158*pow(\(enter)-1,2))-(W/2+\(pillWidth)/2+40)*pow(\(leave),2)"
                let y=layer.map{(Double(height)-118*k)*$0.y} ?? Double(height)*0.26
                let pad=max(2,Int(140*k)),pillHeight=max(2,Int(118*k))
                let swing="0.32*sin(2*PI*5*(t-(\(a+0.75))))*exp(-1.4*max(0,t-(\(a+0.75))))*between(t,\(a+0.75),\(a+1.9))"
                let pop="clip((t-(\(a+0.3)))/0.35,0,1)"
                graph+=";"+stickerIn+"format=rgba,scale=\(pillWidth):\(pillHeight),pad=iw+\(2*pad):ih+\(2*pad):\(pad):\(pad):color=black@0[cta_canvas]"
                graph+=";"+thumbIn+"format=rgba,rotate=a='\(swing)':c=none:ow=iw*1.3:oh=ih*1.3,scale=w='max(2,\(234*k)*(1+2.70158*pow(\(pop)-1,3)+1.70158*pow(\(pop)-1,2))*(1-\(leave)))':h=-1:eval=frame[cta_thumb]"
                graph+=";[cta_canvas][cta_thumb]overlay=x='\(Double(pad)+thumbX*k)-w/2':y='\(Double(pad)+59*k)-h/2':enable='between(t,\(a+0.3),\(b+0.4))':format=auto\(layer?.rotateFilter ?? "")[cta_group]"
                graph+=";"+video+"[cta_group]overlay=x='\(x)+\(pillWidth)/2-w/2':y='\(y)+\(pillHeight)/2-h/2':enable='between(t,\(a),\(b+0.4))'[cta_sticker]"
                video="[cta_sticker]"
            }
        }
        if style != "sticker" {
            try place("badge",asset:"closing-badge",defaultStart:max(0,total-1.8),defaultEnd:total,referenceWidth:680,defaultY:0.772)
        }
    }
}
