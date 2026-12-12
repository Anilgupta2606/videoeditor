import AppKit

enum SubscribeOverlay {
    // Each bitmap is drawn in reference pixels and scaled once to the output resolution.
    private static func image(_ name:String, _ width:Int, _ height:Int, _ folder:URL,
                              draw:()->Void) throws -> URL {
        guard let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:width,pixelsHigh:height,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0),
              let context=NSGraphicsContext(bitmapImageRep:bitmap) else { throw StudioError("Could not prepare the subscribe artwork.") }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=context
        draw()
        NSGraphicsContext.restoreGraphicsState()
        guard let png=bitmap.representation(using:.png,properties:[:]) else {throw StudioError("Could not draw the subscribe artwork.")}
        let url=folder.appendingPathComponent(name+".png")
        try png.write(to:url)
        return url
    }

    private static func pill(_ rect:NSRect,_ radius:CGFloat,_ color:NSColor) {
        color.setFill()
        NSBezierPath(roundedRect:rect,xRadius:radius,yRadius:radius).fill()
    }

    private static func label(_ text:String,_ rect:NSRect,_ size:CGFloat,_ color:NSColor) {
        let attributes:[NSAttributedString.Key:Any]=[.font:NSFont.boldSystemFont(ofSize:size),.foregroundColor:color]
        let string=text as NSString, bounds=string.size(withAttributes:attributes)
        string.draw(at:NSPoint(x:rect.midX-bounds.width/2,y:rect.midY-bounds.height/2),withAttributes:attributes)
    }

    static func append(style:String,layers:[String:LayerRange]?,trim:Double,total:Double,offset:Double,length:Double,width:Int,height:Int,folder:URL,
                       args:inout [String],graph:inout String,video:inout String,next:inout Int) throws {
        guard ["brandvideo","copyshort","both","sticker"].contains(style),total>0 else{return}
        let k=Double(min(width,height))/1080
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
                let sticker=try image("subscribe",940,118,folder){
                    pill(NSRect(x:0,y:0,width:940,height:118),59,NSColor(srgbRed:1,green:0,blue:0.2,alpha:1))
                    label("Like & Subscribe",NSRect(x:106,y:0,width:804,height:118),76,.white)
                }
                let thumb=try image("thumb",180,180,folder){
                    label("👍",NSRect(x:0,y:0,width:180,height:180),142,.white)
                }
                let stickerIn=input(sticker),thumbIn=input(thumb)
                let enter="clip((t-(\(a)))/0.45,0,1)",leave="clip((t-(\(b)))/0.35,0,1)"
                let pillWidth=max(2,Int(940*k))
                let center=layer.map{"(W-\(pillWidth))*\($0.x)"} ?? "(W-\(pillWidth))/2+\(26*k)"
                let x="\(center)+(W/2+\(pillWidth)/2)*(0-2.70158*pow(\(enter)-1,3)-1.70158*pow(\(enter)-1,2))-(W/2+\(pillWidth)/2+40)*pow(\(leave),2)"
                let y=layer.map{(Double(height)-118*k)*$0.y} ?? Double(height)*0.26
                let pad=max(2,Int(140*k)),pillHeight=max(2,Int(118*k))
                let swing="0.32*sin(2*PI*5*(t-(\(a+0.75))))*exp(-1.4*max(0,t-(\(a+0.75))))*between(t,\(a+0.75),\(a+1.9))"
                let pop="clip((t-(\(a+0.3)))/0.35,0,1)"
                graph+=";"+stickerIn+"format=rgba,scale=\(pillWidth):\(pillHeight),pad=iw+\(2*pad):ih+\(2*pad):\(pad):\(pad):color=black@0[cta_canvas]"
                graph+=";"+thumbIn+"format=rgba,rotate=a='\(swing)':c=none:ow=iw*1.3:oh=ih*1.3,scale=w='max(2,\(234*k)*(1+2.70158*pow(\(pop)-1,3)+1.70158*pow(\(pop)-1,2))*(1-\(leave)))':h=-1:eval=frame[cta_thumb]"
                graph+=";[cta_canvas][cta_thumb]overlay=x='\(Double(pad)+45*k)-w/2':y='\(Double(pad)+59*k)-h/2':enable='between(t,\(a+0.3),\(b+0.4))':format=auto\(layer?.rotateFilter ?? "")[cta_group]"
                graph+=";"+video+"[cta_group]overlay=x='\(x)+\(pillWidth)/2-w/2':y='\(y)+\(pillHeight)/2-h/2':enable='between(t,\(a),\(b+0.4))'[cta_sticker]"
                video="[cta_sticker]"
            }
        }
        let layer=layers?["badge"],begin=layers?["badge"].map{$0.start-trim} ?? max(0,total-1.8),stop=layers?["badge"].map{$0.end-trim} ?? total
        guard style != "sticker",intersects(begin,stop) else{return}
        let badge=try image("closing-badge",870,168,folder){
            pill(NSRect(x:0,y:0,width:870,height:168),30,NSColor(white:0.03,alpha:0.72))
            for (text,rect) in [("👍 Like",NSRect(x:36,y:35,width:283,height:98)),("🔔 Subscribe",NSRect(x:339,y:35,width:495,height:98))] {
                pill(rect,49,.white)
                label(text,rect,51,.black)
            }
        }
        let badgeIn=input(badge),a=begin-offset
        let x=layer.map{"(W-w)*\($0.x)"} ?? "(W-w)/2",y=layer.map{"(H-h)*\($0.y)"} ?? "min(H*0.772,H*0.92-h)"
        // Fade on the original edit clock, including previews that start inside the fade.
        graph+=";"+badgeIn+"format=rgba,scale=\(max(2,Int(783*k))):-2,setpts=PTS+\(offset)/TB,fade=t=in:st=\(max(0,begin)):d=0.2:alpha=1,setpts=PTS-\(offset)/TB\(layer?.rotateFilter ?? "")[cta_badge];"+video+"[cta_badge]overlay=x='\(x)+if(between(t,\(a),\(a+0.3)),(random(0)-0.5)*\(40*k),0)':y='\(y)':enable='between(t,\(a),\(stop-offset))'[cta_complete]"
        video="[cta_complete]"
    }
}
