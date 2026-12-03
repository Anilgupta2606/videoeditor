import Foundation
import AppKit

@main struct RenderCheck {
    static func main() throws {
        let fm=FileManager.default, folder=fm.temporaryDirectory.appendingPathComponent("studio-check-"+UUID().uuidString)
        try fm.createDirectory(at:folder,withIntermediateDirectories:true)
        defer{try? fm.removeItem(at:folder)}
        func file(_ name:String)->URL{folder.appendingPathComponent(name)}
        func ff(_ args:[String]) throws { _ = try Renderer.run("ffmpeg",["-v","error","-nostdin"]+args) }
        try ff(["-f","lavfi","-i","color=black:s=320x180:r=10:d=2,drawbox=x=248:y=16:w=20:h=12:c=white:t=fill",
                "-f","lavfi","-i","sine=frequency=350:duration=2","-c:v","libx264","-c:a","aac",file("source.mp4").path])
        try ff(["-f","lavfi","-i","color=red:s=80x80","-frames:v","1",file("host.png").path])
        try ff(["-f","lavfi","-i","sine=frequency=800:duration=0.4",file("music.wav").path])
        var edit=Edit();edit.source=file("source.mp4").path
        let media=try Renderer.probe(edit.source)
        precondition(media.width==320 && media.height==180 && media.audio)
        edit.removal=Region(x:0.76,y:0.07,w:0.1,h:0.12)
        let patched=try Renderer.render(edit,media,from:0,seconds:1,frame:true,output:nil)
        let sourceImage=try Renderer.sourceFrame(edit,media,0)
        func brightness(_ data:Data)->CGFloat {
            let bitmap=NSBitmapImageRep(data:data)!
            return bitmap.colorAt(x:256,y:20)!.usingColorSpace(.deviceRGB)!.redComponent
        }
        precondition(brightness(sourceImage)>0.8 && brightness(patched)<0.2)
        edit.watermark="@HEART"
        let marked=try Renderer.render(edit,media,from:0,seconds:1,frame:true,output:nil)
        let mark=NSBitmapImageRep(data:marked)!
        precondition((148..<174).contains { y in (190..<312).contains { x in
            mark.colorAt(x:x,y:y)!.usingColorSpace(.deviceRGB)!.redComponent > 0.16
        } })
        if ProcessInfo.processInfo.environment["TEST_LOCAL_FILL"] == "1" {
            edit.aiFill=true;edit.removalStart=0.2;edit.removalEnd=0.6
            let out=file("ai.mp4")
            _ = try Renderer.render(edit,media,from:0,seconds:1,frame:false,output:out,progress:file("progress"))
            let progress=try String(contentsOf:file("progress"),encoding:.utf8)
            precondition(progress.contains("complete"))
            var result=Edit();result.source=out.path
            let info=try Renderer.probe(result.source)
            for (time,expected) in [(0.0,true),(0.3,false),(0.8,true)] {
                let sample=try Renderer.sourceFrame(result,info,time)
                precondition((brightness(sample)>0.6)==expected,"Unexpected AI mask at \(time)")
            }
            edit.aiFill=nil;edit.removalStart=0;edit.removalEnd=0
        }
        var hostEdit=Edit();hostEdit.source=edit.source;hostEdit.host=file("host.png").path
        let badge=try Renderer.render(hostEdit,media,from:0,seconds:1,frame:true,output:nil)
        let hostFrame=NSBitmapImageRep(data:badge)!
        let center=hostFrame.colorAt(x:27,y:152)!.usingColorSpace(.deviceRGB)!
        let corner=hostFrame.colorAt(x:13,y:138)!.usingColorSpace(.deviceRGB)!
        let outside=hostFrame.colorAt(x:46,y:152)!.usingColorSpace(.deviceRGB)!
        precondition(center.redComponent>0.7 && center.greenComponent<0.25)
        precondition(corner.redComponent<0.2 && outside.redComponent<0.2,"Host must be circular and about one-sixth of the short edge.")
        edit.host=file("host.png").path;edit.music=file("music.wav").path
        edit.hook="What's below? 100%";edit.banner="THE DEEP";edit.watermark="@heart";edit.hookSeconds=0.4
        edit.grade="Vivid";edit.sharpen=true;edit.trimIn=0.2;edit.trimOut=1.4
        edit.crop=Region(x:0.1,y:0,w:0.8,h:1);edit.framing="9:16 fit"
        for (i,replace) in [false,true].enumerated() {
            edit.replaceMusic=replace; edit.mute=replace
            let path=file("result-\(i).mp4")
            _ = try Renderer.render(edit,media,from:edit.trimIn,seconds:5,frame:false,output:path)
            let result=try Renderer.probe(path.path)
            precondition(result.width==1080 && result.height==1920 && result.audio && abs(result.duration-1.2)<0.12)
        }
        edit.framing="Original";edit.resolution="Full HD";edit.music="";edit.mute=true
        let path=file("silent.mp4")
        _ = try Renderer.render(edit,media,from:0.8,seconds:0.4,frame:false,output:path)
        let silent=try Renderer.probe(path.path)
        precondition(!silent.audio && min(silent.width,silent.height)==1080)
        edit.framing="9:16 fill";edit.resolution="4K"
        let image=try Renderer.render(edit,media,from:1,seconds:1,frame:true,output:nil)
        let bitmap=NSBitmapImageRep(data:image)!
        precondition(bitmap.pixelsWide==2160 && bitmap.pixelsHigh==3840)
        let restored=try JSONDecoder().decode(Edit.self,from:JSONEncoder().encode(edit)); precondition(restored==edit)
        print("Passed frame selection, delogo, titles, host, grade, crop, fit/fill, trim, music, mute, upscaling and project round-trip.")
    }
}
