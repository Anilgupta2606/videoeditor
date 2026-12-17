import Foundation

enum SubscribeOverlay {
    static func append(style:String,layers:[String:LayerRange]?,trim:Double,total:Double,offset:Double,length:Double,width:Int,height:Int,folder:URL,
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
            let scaled=max(2,Int(Double(referenceWidth)*unit))
            let x="(W-w)*\(layer?.x ?? 0.5)"
            let y="(H-h)*\(layer?.y ?? defaultY)"
            let fade=min(0.22,(end-begin)/3)
            let rise=key=="sticker" ? "+\(32*unit)*pow(max(0,1-(t-(\(begin)))/\(fade)),2)" : ""
            // Repeat the scaled frame in memory so the PNG is decoded only once.
            let clock=max(0,-begin)
            graph+=";[\(next):v]format=rgba,scale=\(scaled):-2,loop=loop=-1:size=1:start=0,setpts=N/(25*TB)+\(clock)/TB"
            graph+=",fade=t=in:st=\(max(0,begin)):d=\(fade):alpha=1,fade=t=out:st=\(end+clock-fade):d=\(fade):alpha=1"
            graph+=",setpts=PTS-\(clock)/TB\(layer?.rotateFilter ?? "")[cta_\(key)]"
            graph+=";"+video+"[cta_\(key)]overlay=x='\(x)':y='\(y)\(rise)':enable='gte(t,\(begin))*lt(t,\(end))'[with_\(key)]"
            video="[with_\(key)]";next+=1
        }
        if ["brandvideo","both","sticker"].contains(style),total>=9 {
            let long=total>90
            let start=long ? max(30,min(total*0.3,total-20)) : max(3,min(total*0.62,total-4.7))
            let begin=(start*100).rounded()/100
            try place("sticker",asset:"subscribe",defaultStart:begin,defaultEnd:begin+(long ? 3.9:3.2),referenceWidth:620,defaultY:0.26)
        }
        if style != "sticker" {
            try place("badge",asset:"closing-badge",defaultStart:max(0,total-1.8),defaultEnd:total,referenceWidth:680,defaultY:0.772)
        }
    }
}
