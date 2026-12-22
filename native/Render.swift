import AppKit
import Foundation

struct StudioError: LocalizedError {
    let message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}

struct Region: Codable, Equatable {
    var x: Double, y: Double, w: Double, h: Double
    func pixels(_ width: Int, _ height: Int, inset: Int = 0) throws -> (Int, Int, Int, Int) {
        guard [x,y,w,h].allSatisfy({ $0.isFinite && $0 >= 0 && $0 <= 1 }) else { throw StudioError("Invalid selection.") }
        let left = max(inset, Int(x * Double(width)) / 2 * 2)
        let top = max(inset, Int(y * Double(height)) / 2 * 2)
        let right = min(width-inset, Int(ceil((x+w)*Double(width)/2))*2)
        let bottom = min(height-inset, Int(ceil((y+h)*Double(height)/2))*2)
        guard right-left >= 4, bottom-top >= 4 else { throw StudioError("Draw a larger selection.") }
        return (left,top,right-left,bottom-top)
    }
}

struct FocusPoint: Codable, Equatable { var at:Double, x:Double, y:Double }
struct SpeechSpan: Codable, Equatable { var at:Double, end:Double }
struct TitleCue: Codable, Equatable {
    let kind:String, text:String, transition:String
    let from:Double, until:Double
    let enter:Bool, exit:Bool
}
struct LayerRange: Codable, Equatable {var start:Double,end:Double,x:Double,y:Double;var rotation:Double?
    var rotateFilter:String{
        let degrees=(rotation ?? 0).truncatingRemainder(dividingBy:360)
        if degrees==0{return ""}
        let a=degrees*Double.pi/180
        return ",format=rgba,rotate=\(a):ow=ceil(rotw(\(a))):oh=ceil(roth(\(a))):c=none"
    }
}
struct MusicRange: Codable, Equatable {var start:Double,end:Double,gain:Double,fadeIn:Double,fadeOut:Double}
struct Edit: Codable, Equatable {
    var source = "", hook = "", banner = "", watermark = "", host = "", music = ""
    var hookSeconds = 3.0, trimIn = 0.0, trimOut = 0.0, musicVolume = 0.35, musicStartOffset = 0.0
    var mute = false, replaceMusic = false, sharpen = false
    var bedOnly:Bool?
    var grade = "Original", framing = "Original", resolution = "Source"
    var crop: Region?, removal: Region?
    var focusPoints:[FocusPoint]?, speechSpans:[SpeechSpan]?
    var layers:[String:LayerRange]?,musicAutomation:[MusicRange]?,proxy:Bool?,captionPlacement:String?
    var subscribeStyle:String?
    var stickerSize:Double?,badgeSize:Double?
    var hookScale:Double?,bannerScale:Double?,hookX:Double?,hookY:Double?,bannerX:Double?,bannerY:Double?
    var hookFont:String?,bannerFont:String?
    var hookBold:Bool?,bannerBold:Bool?,hookItalic:Bool?,bannerItalic:Bool?,hookColor:String?,bannerColor:String?
    var hostSide:String?, bannerLow:Bool?
    var captionFile: String?, instrumentalFile: String?
    var aiFill: Bool?, removalEnabled: Bool?
    var watermarkOpacity: Double?
    var titleCues:[TitleCue]?
    var logo: String?
    var logoFrom: Double?, logoUntil: Double?
    var logoX: Double?, logoY: Double?, logoScale: Double?, logoOpacity: Double?
    var removalStart = 0.0, removalEnd = 0.0
}
struct Media {
    var width: Int, height: Int, duration: Double, audio: Bool
    var rate = "30"
}
enum Renderer {
    static let grades = ["Original":"","Vivid":"eq=saturation=1.2:contrast=1.04","Warm":"colorchannelmixer=rr=1.05:bb=0.95","Cool":"colorchannelmixer=rr=0.95:bb=1.05","Brighten":"eq=gamma=1.14","Contrast":"eq=contrast=1.12","Monochrome":"hue=s=0","Vignette":"vignette=PI/6","Denoise":"hqdn3d=2:1.5:3:2.25",
        "Golden Hour":"colorbalance=rm=.06:gm=.025:bh=-.06,eq=saturation=1.13",
        "Porcelain":"eq=contrast=.91:brightness=.035:saturation=.79",
        "Blue Hour":"colorbalance=bs=.10:bm=.06:rs=-.05,eq=saturation=.88",
        "Amber Film":"colorbalance=rs=.07:gm=.015:bh=-.09,eq=contrast=.94:saturation=.85",
        "Neon Night":"colorbalance=bs=.09:rh=.07,eq=contrast=1.13:saturation=1.36",
        "Silver Noir":"hue=s=0,eq=contrast=1.17:brightness=.015",
        "Teal & Copper":"colorbalance=rs=-.08:gs=.035:bs=.07:rh=.10:bh=-.07,eq=contrast=1.06",
        "Rose Mist":"colorbalance=rm=.065:gm=-.025:bm=.035,eq=contrast=.90:brightness=.035:saturation=.86",
        "Forest Green":"colorbalance=gs=.055:gm=.045:rm=-.04,eq=saturation=.92:contrast=1.06",
        "Desert Dust":"colorbalance=rh=.085:bh=-.09,eq=saturation=.70:contrast=.94:brightness=.022",
        "Lavender Dusk":"colorbalance=bs=.08:rm=.045:gm=-.045:bm=.07,eq=saturation=.84",
        "Anime Pop":"eq=contrast=1.10:saturation=1.40:gamma=1.04",
        "Pastel Bloom":"eq=contrast=.83:brightness=.05:saturation=.78:gamma=1.06",
        "Deep Ocean":"colorbalance=rs=-.09:gs=.035:bs=.12:bm=.045,eq=contrast=1.11:gamma=.95",
        "Midnight Thriller":"colorbalance=bs=.06:gs=.025:rs=-.035,eq=gamma=.88:saturation=.68:contrast=1.12",
        "Retro Sepia":"colorchannelmixer=rr=.393:rg=.769:rb=.189:gr=.349:gg=.686:gb=.168:br=.272:bg=.534:bb=.131",
        "Faded Print":"eq=contrast=.79:brightness=.034:saturation=.67,colorbalance=rs=.035:bs=.025",
        "Graphic Ink":"hue=s=0,eq=contrast=1.48:gamma=.90"]
    static let gradeNames = ["Original","Vivid","Warm","Cool","Brighten","Contrast","Monochrome","Vignette","Denoise", "Golden Hour", "Porcelain", "Blue Hour", "Amber Film", "Neon Night", "Silver Noir", "Teal & Copper", "Rose Mist", "Forest Green", "Desert Dust", "Lavender Dusk", "Anime Pop", "Pastel Bloom", "Deep Ocean", "Midnight Thriller", "Retro Sepia", "Faded Print", "Graphic Ink"]
    static func run(_ tool: String, _ args: [String], _ folder: URL? = nil) throws -> Data {
        let paths = ["/opt/homebrew/bin/","/usr/local/bin/"]
        guard let bin = paths.map({$0+tool}).first(where:FileManager.default.isExecutableFile(atPath:)) else { throw StudioError("Install FFmpeg with Homebrew to use this editor.") }
        let p = Process(), pipe = Pipe()
        p.executableURL = URL(fileURLWithPath:bin); p.arguments = ProcessInfo.processInfo.environment["STUDIO_WEB"] == "1" ? args.flatMap { $0 == "-i" ? ["-format_whitelist","mov,matroska,webm,image2,image2pipe,png_pipe,jpeg_pipe,webp_pipe,wav,mp3,aac,flac,ogg","-i"] : [$0] } : args; p.currentDirectoryURL=folder
        p.standardOutput=pipe; p.standardError=pipe
        try p.run()
        let data=pipe.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        guard p.terminationStatus==0 else { throw StudioError(String((String(data:data,encoding:.utf8) ?? "Media processing failed").suffix(900))) }
        return data
    }
    static func probe(_ file: String) throws -> Media {
        let allowed = ProcessInfo.processInfo.environment["STUDIO_WEB"] == "1" ? ["-format_whitelist","mov,matroska,webm"]:[]
        let data=try run("ffprobe",allowed+["-v","error","-protocol_whitelist","file,pipe","-show_streams","-show_format","-of","json",file])
        let json=try JSONSerialization.jsonObject(with:data) as? [String:Any]
        let streams=json?["streams"] as? [[String:Any]] ?? []
        guard let v=streams.first(where:{$0["codec_type"] as? String=="video"}),
              let width=v["width"] as? Int, let height=v["height"] as? Int,
              let duration=Double((v["duration"] as? String) ?? "") ?? Double((json?["format"] as? [String:Any])?["duration"] as? String ?? ""),
              duration.isFinite, duration>0 else { throw StudioError("Choose a readable video with a known duration.") }
        let sar=(v["sample_aspect_ratio"] as? String ?? "").split(separator:":").compactMap{Double($0)}
        let ratio = sar.count==2 && sar[0]>0 && sar[1]>0 ? sar[0]/sar[1] : 1
        let w=max(2,Int((Double(width)*ratio/2).rounded())*2), h=max(2,height/2*2)
        let rotation=(v["side_data_list"] as? [[String:Any]])?.compactMap{$0["rotation"] as? Int}.first ?? 0
        let swap=abs(rotation)%180==90
        let rate = v["avg_frame_rate"] as? String ?? "30"
        return Media(width:swap ? h:w,height:swap ? w:h,duration:duration,audio:streams.contains{$0["codec_type"] as? String=="audio"},rate:rate=="0/0" ? "30":rate)
    }
    private static let fillLock=NSLock()
    static func fill(_ e:Edit,_ m:Media,start:Double,length:Double,rect:[Int],single:Bool,to url:URL,progress:URL?) throws {
        fillLock.lock()
        defer {fillLock.unlock()}
        let root=FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/HEART Studio/Fill")
        let python=root.appendingPathComponent("venv/bin/python")
        let model=root.appendingPathComponent("lama_fp32.onnx")
        guard FileManager.default.isExecutableFile(atPath:python.path),FileManager.default.isReadableFile(atPath:model.path) else {throw StudioError("Install local AI fill using native/install-fill.sh first.")}
        let sibling=URL(fileURLWithPath:CommandLine.arguments[0]).deletingLastPathComponent().appendingPathComponent("fill.py")
        guard let script=Bundle.main.url(forResource:"fill",withExtension:"py") ?? (FileManager.default.isReadableFile(atPath:sibling.path) ? sibling:nil) else {throw StudioError("AI fill component missing from app bundle.")}
        let p=Process(), errors=Pipe()
        p.executableURL=python
        guard let ffmpeg=["/opt/homebrew/bin/ffmpeg","/usr/local/bin/ffmpeg"].first(where:FileManager.default.isExecutableFile(atPath:)) else {throw StudioError("FFmpeg is missing.")}
        p.arguments=[script.path,model.path,ffmpeg,e.source,url.path,stamp(start),stamp(length),m.rate]+([m.width,m.height]+rect+[single ? 1:0]).map(String.init)
        if let progress {p.arguments?.append(progress.path)}
        p.standardError=errors
        try p.run()
        let data=errors.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        guard p.terminationStatus==0 else {throw StudioError("AI fill failed. "+String((String(decoding:data,as:UTF8.self)).suffix(550)))}
    }
    static func stamp(_ t:Double)->String {String(format:"%.6f",locale:Locale(identifier:"en_US_POSIX"),t)}
    static func frameStep(_ media: Media) -> Double {
        let parts=media.rate.split(separator:"/").compactMap { Double($0) }
        guard let n=parts.first,n>0 else {return 1/30.0}
        return (parts.count==2 ? parts[1]:1)/n
    }
    static func sourceFrame(_ e: Edit,_ m: Media,_ time: Double) throws -> Data {
        let w=min(960,m.width), h=max(2,Int(Double(w*m.height)/Double(m.width)))
        return try run("ffmpeg",["-v","error","-nostdin","-ss",stamp(min(time,max(0,m.duration-frameStep(m)))),"-protocol_whitelist","file,pipe","-i",e.source,"-vf","scale=\(w):\(h),setsar=1","-frames:v","1","-f","image2pipe","-vcodec","mjpeg","pipe:1"])
    }
    // Preview and export use the same filter graph. Time is measured on the original source.
    static func filterSheet(_ edit: Edit, _ media: Media, at time: Double) throws -> Data {
        let count = gradeNames.count
        let inputs = (0..<count).map { "[s\($0)]" }.joined()
        var graph = ["[0:v:0]scale=112:84:force_original_aspect_ratio=increase,crop=112:84,setsar=1,split=\(count)" + inputs]
        for (index, name) in gradeNames.enumerated() {
            let filter = grades[name] ?? ""
            graph.append("[s\(index)]" + (filter.isEmpty ? "null" : filter) + "[g\(index)]")
        }
        graph.append((0..<count).map { "[g\($0)]" }.joined() + "hstack=inputs=\(count)[sheet]")
        let seconds = min(max(0,time),max(0,media.duration-0.1))
        let jpeg = try run("ffmpeg",["-v","error","-nostdin","-ss",stamp(seconds),"-protocol_whitelist","file,pipe","-i",edit.source,"-filter_complex_threads","1","-filter_complex",graph.joined(separator:";"),"-map","[sheet]","-frames:v","1","-f","image2pipe","-vcodec","mjpeg","pipe:1"])
        guard !jpeg.isEmpty else { throw StudioError("No filter preview frame available.") }
        return try JSONSerialization.data(withJSONObject:["names":gradeNames,"jpeg":jpeg.base64EncodedString()])
    }

    static func titleFont(_ choice:String,hook:Bool,bold:Bool,italic:Bool)->NSFont {
        let pairs=["Anime":["Teko-Bold","BarlowCondensed-SemiBold"],"Mystery":["BarlowCondensed-ExtraBold","BarlowSemiCondensed-Medium"],"Cinzel":["Cinzel-Bold","Cinzel-Medium"]]
        let name=pairs[choice]?[hook ? 0:1] ?? choice
        let manager=NSFontManager.shared
        var font:NSFont?
        if pairs.values.joined().contains(name),let url=Bundle.main.url(forResource:name,withExtension:"ttf",subdirectory:"fonts"),
           let descriptor=(CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [NSFontDescriptor])?.first {
            font=NSFont(descriptor:descriptor,size:100)
        }
        if font == nil {
            let traits:NSFontTraitMask=bold ? (italic ? [.boldFontMask,.italicFontMask]:.boldFontMask) : (italic ? .italicFontMask:[])
            font=manager.font(withFamily:name,traits:traits,weight:bold ? 9:5,size:100) ?? NSFont(name:name,size:100)
        }
        return font ?? NSFont.systemFont(ofSize:100)
    }

    static func render(_ e: Edit,_ m: Media, from position: Double, seconds: Double, frame: Bool, output: URL?, progress: URL? = nil) throws -> Data {
        let end=e.trimOut>0 ? min(m.duration,e.trimOut):m.duration
        guard e.trimIn>=0, end-e.trimIn>=0.1 else { throw StudioError("The end must follow the start by at least 0.1 seconds.") }
        let start=min(max(position,e.trimIn),max(e.trimIn,end-(frame ? frameStep(m):0.1))), length=min(seconds,end-start)
        let work=FileManager.default.temporaryDirectory.appendingPathComponent("heart-render-"+UUID().uuidString)
        try FileManager.default.createDirectory(at:work,withIntermediateDirectories:true)
        defer { try? FileManager.default.removeItem(at:work) }
        var args=["-nostdin","-v","error","-ss",stamp(start),"-protocol_whitelist","file,pipe","-i",e.source]
        let proxy = e.proxy == true && !frame
        if frame || proxy {args.insert(contentsOf:["-threads","2","-filter_complex_threads","2"],at:0)}
        var w=m.width,h=m.height, filters=["scale=\(w):\(h)","setsar=1"]
        var patch: (URL, Int, Int, Double, Double)?
        if let region=e.removal, e.removalEnabled != false {
            let (x,y,bw,bh)=try region.pixels(w,h,inset:e.aiFill == true ? 0:2)
            let until=e.removalEnd>0 ? e.removalEnd:m.duration
            guard until > e.removalStart else { throw StudioError("Check the watermark removal time range.") }
            if e.aiFill == true {
                let begin=max(start,e.removalStart), stop=min(start+length,until)
                if begin < stop && (!frame || begin == start) {
                    let url=work.appendingPathComponent("patch.mkv")
                    try fill(e,m,start:begin,length:stop-begin,rect:[x,y,bw,bh],single:frame,to:url,progress:progress)
                    patch=(url,x,y,begin-start,stop-start)
                }
            } else {
            filters.append("delogo=x=\(x):y=\(y):w=\(bw):h=\(bh):enable='gte(t,\(e.removalStart-start))*lt(t,\(until-start))'")
            }
        }
        if let region=e.crop {
            let (x,y,bw,bh)=try region.pixels(w,h)
            filters.append("crop=\(bw):\(bh):\(x):\(y)"); w=bw;h=bh
        }
        let short=e.framing != "Original", target=proxy ? 360 : (e.resolution=="4K" ? 2160 : 1080)
        if short {
            let height=target*16/9, fill=e.framing=="9:16 fill"
            filters.append("scale=\(target):\(height):force_original_aspect_ratio=\(fill ? "increase":"decrease"):force_divisible_by=2:flags=lanczos")
            if fill, let points=e.focusPoints, !points.isEmpty, e.crop==nil {
                func center(_ value:(FocusPoint)->Double)->String {
                    var terms=[String(value(points[0]))]
                    for (a,b) in zip(points,points.dropFirst()) where b.at>a.at {
                        terms.append("(\(value(b)-value(a)))*clip((t+\(start)-\(a.at))/\(b.at-a.at),0,1)")
                    }
                    return terms.joined(separator:"+")
                }
                filters.append("crop=\(target):\(height):x='clip(iw*(\(center{$0.x}))-ow/2,0,iw-ow)':y='clip(ih*(\(center{$0.y}))-oh/2,0,ih-oh)'")
            } else if e.framing=="9:16 fit (blurred background)" {
                // Build the soft backdrop at low resolution before adding the sharp fitted frame.
                filters.append("split[fit_front][fit_back];[fit_back]scale=144:256:force_original_aspect_ratio=increase,crop=144:256,setsar=1,gblur=sigma=9,scale=\(target):\(height),setsar=1[fit_canvas];[fit_canvas][fit_front]overlay=(W-w)/2:(H-h)/2")
            } else {
            filters.append(fill ? "crop=\(target):\(height)" : "pad=\(target):\(height):(ow-iw)/2:(oh-ih)/2")
            }
            w=target;h=height
        } else if proxy || e.resolution != "Source" {
            let scale=proxy ? min(1,640.0/Double(max(w,h))) : Double(target)/Double(min(w,h)); w=max(2,Int((Double(w)*scale/2).rounded())*2);h=max(2,Int((Double(h)*scale/2).rounded())*2)
            filters.append("scale=\(w):\(h):flags=lanczos")
        }
        filters.append("setsar=1")
        if let g=grades[e.grade], !g.isEmpty {filters.append(g)}
        if e.sharpen {filters.append("unsharp=5:5:0.65")}
        let offset=start-e.trimIn
        func title(_ value:String,_ file:String,_ fraction:Double,_ y:String,_ enable:String,_ watermark:Bool=false, cue:TitleCue?=nil) throws {
            guard !value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {return}
            let hook=file.hasPrefix("hook"), banner=file.hasPrefix("banner")
            let bold=(hook ? e.hookBold : e.bannerBold) ?? true, italic=(hook ? e.hookItalic : e.bannerItalic) ?? false
            let suffix=watermark ? " Bold" : (bold ? " Bold":"")+(italic ? " Italic":"")
            let font="/System/Library/Fonts/Supplemental/Arial"+suffix+".ttf"
            let requested=(hook ? e.hookColor : e.bannerColor) ?? ""
            let color=(!watermark && requested.range(of:"^#[a-fA-F0-9]{6}$",options:.regularExpression) != nil) ? "0x"+String(requested.dropFirst()) : "white"
            let lines=value.components(separatedBy:.newlines)
            let choice=(hook ? e.hookFont:e.bannerFont) ?? "Classic"
            let styled = !watermark && (choice != "Classic" || cue != nil)
            let face=Self.titleFont(choice != "Classic" && styled ? choice:"Arial",hook:hook,bold:bold,italic:italic)
            let longest=lines.map{($0 as NSString).size(withAttributes:[.font:face]).width}.max() ?? 1
            let scale=(hook ? e.hookScale : banner ? e.bannerScale : nil) ?? 1
            let size=max(2,Int(min(Double(w)*fraction*scale,Double(w)*(scale==1 ? 0.87 : 0.98)*100/max(1,longest))))
            try value.write(to:work.appendingPathComponent(file),atomically:true,encoding:.utf8)
            let layer=e.layers?[cue?.kind ?? file.components(separatedBy:".")[0]]
            let customY=hook ? e.hookY : banner ? e.bannerY : nil
            let customX=hook ? e.hookX : banner ? e.bannerX : nil
            let y=customY.map{"(h-th)*"+String($0)} ?? layer.map{"(h-th)*"+String($0.y)} ?? y
            let enable=cue != nil ? enable : layer.map{"between(t,\($0.start-start),\($0.end-start))"} ?? enable
            let x=customX.map{"(w-tw)*"+String($0)} ?? layer.map{"(w-tw)*"+String($0.x)} ?? (watermark ? "w-tw-w*0.04":"(w-tw)/2")
            if styled {
                let scaled=NSFont(descriptor:face.fontDescriptor,size:CGFloat(size)) ?? face
                let rgb=UInt32(requested.dropFirst(),radix:16) ?? 0xffffff
                let ink=NSColor(srgbRed:CGFloat((rgb>>16)&255)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1)
                var attrs:[NSAttributedString.Key:Any]=[.font:scaled,.foregroundColor:ink,.strokeWidth:-4,.strokeColor:NSColor.black.withAlphaComponent(0.8)]
                if italic && !NSFontManager.shared.traits(of:face).contains(.italicFontMask){attrs[.obliqueness]=0.22}
                if bold && !NSFontManager.shared.traits(of:face).contains(.boldFontMask){attrs[.expansion]=0.035}
                let text=NSAttributedString(string:value,attributes:attrs), box=text.size(), pad=CGFloat(size)*0.22+2
                let width=max(2,Int(ceil(box.width+pad*2))),height=max(2,Int(ceil(box.height+pad*2)))
                guard let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:width,pixelsHigh:height,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0),let context=NSGraphicsContext(bitmapImageRep:bitmap) else {throw StudioError("Could not draw the title.")}
                NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=context
                text.draw(at:NSPoint(x:pad,y:pad));NSGraphicsContext.restoreGraphicsState()
                let key=String(file.dropLast(4))
                guard let png=bitmap.representation(using:.png,properties:[:]) else {throw StudioError("Could not encode the title.")}
                try png.write(to:work.appendingPathComponent(key+".png"))
                var px="(W-w)*"+String(customX ?? layer?.x ?? 0.5)
                var py=(customY ?? layer?.y).map{"(H-h)*"+String($0)} ?? y.replacingOccurrences(of:"h*",with:"H*")
                if let cue, cue.transition != "cut" {
                    let span=min(0.28,(cue.until-cue.from)/3)
                    let enter=cue.enter ? "pow(max(0,1-(t-(\(cue.from-start)))/\(span)),2)" : "0"
                    let exit=cue.exit ? "pow(max(0,1-((\(cue.until-start))-t)/\(span)),2)" : "0"
                    let motion="*(\(enter)-\(exit))"
                    if cue.transition=="rise" {py+="+H"+motion} else {px+="+W"+motion}
                }
                filters.append("null[bg_\(key)];movie=\(key).png,format=rgba\(layer?.rotateFilter ?? "")[txt_\(key)];[bg_\(key)][txt_\(key)]overlay=x='\(px)':y='\(py)':enable='\(enable)'")
                return
            }
            let draw="drawtext=fontfile='\(font)':textfile=\(file):expansion=none:fontsize=\(size):fontcolor=\(color)@\(watermark ? String(max(0.05,min(1,e.watermarkOpacity ?? 0.32))):"1"):borderw=\(watermark ? 0:max(1,size/18)):bordercolor=black@0.8"
            if let layer, !layer.rotateFilter.isEmpty {
                let key=String(file.prefix(while:{$0 != "."})),bw=max(4,Int(ceil(longest*Double(size)/100))+8),bh=max(4,Int(ceil(Double(lines.count*size)*1.3))+6)
                filters.append("null[bg_\(key)];color=c=black@0:s=\(bw)x\(bh),format=rgba,\(draw):x=4:y=3\(layer.rotateFilter)[txt_\(key)];[bg_\(key)][txt_\(key)]overlay=x='(W-w)*\(customX ?? layer.x)':y='(H-h)*\(customY ?? layer.y)':enable='\(enable)'")
            } else {filters.append(draw+":x=\(x):y=\(y):enable='\(enable)'")}
        }
        if let cues=e.titleCues {
            for (i,cue) in cues.enumerated() where cue.until>start && cue.from<start+length {
                let isHook=cue.kind=="hook"
                let visible="gte(t,\(cue.from-start))*lt(t,\(cue.until-start))"
                try title(cue.text,"\(cue.kind)\(i).txt",isHook ? 0.065:0.052,isHook ? "h*0.12":(e.bannerLow==true ? "h*0.72":"h*0.10"),visible,cue:cue)
            }
        } else {
            let hookEnd=e.hook.isEmpty ? 0:e.hookSeconds
            try title(e.hook,"hook.txt",0.065,"h*0.12","lt(t,\(hookEnd-offset))")
            try title(e.banner,"banner.txt",0.052,e.bannerLow==true ? "h*0.72":"h*0.10","gte(t,\(hookEnd-offset))")
        }
        try title(e.watermark,"watermark.txt",0.042,"h-th-h*0.06","1",true)
        var graph="[0:v:0]", next=1
        if let (url,x,y,begin,stop)=patch {
            args += ["-i",url.path]
            graph += filters.prefix(2).joined(separator:",")+"[src];[1:v]setpts=PTS-STARTPTS+\(begin)/TB[patch];[src][patch]overlay=x=\(x):y=\(y):enable='gte(t,\(begin))*lt(t,\(stop))'[clean];[clean]"
            filters.removeFirst(2)
            next+=1
        }
        graph+=filters.joined(separator:",")+"[base]"
        var video="[base]"
        if !e.host.isEmpty {
            let still = ["png","jpg","jpeg","webp","heic"].contains(URL(fileURLWithPath:e.host).pathExtension.lowercased())
            if !still {args += ["-stream_loop","-1","-ss",stamp(offset)]}
            args += ["-protocol_whitelist","file,pipe","-i",e.host]
            let badge=max(2,Int((Double(min(w,h))/12).rounded())*2)
            let radius=Double(badge)/2
            let ring=max(1,Double(badge)*7/180)
            let distance="hypot(X-\(radius-0.5),Y-\(radius-0.5))"
            let rim="gte(\(distance),\(radius-ring))"
            let channels=["r","g","b"].map{"\($0)='if(\(rim),255,\($0)(X,Y))'"}.joined(separator:":")
            let portraitCrop="crop='min(iw,ih)*0.66':'min(iw,ih)*0.66':'(iw-ow)/2':'ih*0.06'"
            let alpha="a='if(lt(\(distance),\(radius)),if(\(rim),255,alpha(X,Y)),0)'"
            let badgeFilter="\(portraitCrop),scale=\(badge):\(badge),setsar=1,format=rgba,geq=\(channels):\(alpha)"
            let layer=e.layers?["host"]
            let x=layer.map{"(W-w)*"+String($0.x)} ?? (e.hostSide=="right" ? "W-w-W*0.04":"W*0.04")
            let y=layer.map{"(H-h)*"+String($0.y)} ?? "H-h-H*0.07"
            let enable=layer.map{":enable='between(t,\($0.start-start),\($0.end-start))'"} ?? ""
            graph+=";[\(next):v]\(badgeFilter)\(layer?.rotateFilter ?? "")[host];[base][host]overlay=x=\(x):y=\(y):eof_action=repeat"+enable+"[branded]"
            video="[branded]"; next+=1
        }
        if let captions=e.captionFile {
            let styled=captions.hasSuffix(".ass")
            let name=styled ? "speech.ass":"speech.srt"
            try FileManager.default.copyItem(at:URL(fileURLWithPath:captions),to:work.appendingPathComponent(name))
            let subtitle=styled ? "ass=speech.ass":"subtitles=speech.srt:force_style='FontName=Arial,Bold=1,FontSize=17,Outline=2,Alignment=\(e.captionPlacement=="high" ? 8 : e.captionPlacement=="middle" ? 5 : 2),MarginV=22'"
            graph+=";"+video+"setpts=PTS+\(start)/TB,\(subtitle),setpts=PTS-\(start)/TB[captioned]"
            video="[captioned]"
        }
        if let style=e.subscribeStyle {
            try SubscribeOverlay.append(style:style,stickerScale:(e.stickerSize ?? 100)/100,badgeScale:(e.badgeSize ?? 100)/100,layers:e.layers,trim:e.trimIn,total:end-e.trimIn,offset:offset,length:length,width:w,height:h,folder:work,args:&args,graph:&graph,video:&video,next:&next)
        }
        if let logo=e.logo, !logo.isEmpty {
            let width=max(1,Int(Double(w)*(e.logoScale ?? 0.16)))
            let height=max(1,Int(Double(h)*(e.logoScale ?? 0.16)))
            args += ["-protocol_whitelist","file,pipe","-i",logo]
            graph+=";[\(next):v]scale=\(width):\(height):force_original_aspect_ratio=decrease,format=rgba,colorchannelmixer=aa=\(e.logoOpacity ?? 0.34)[mark]"
            let from=(e.logoFrom ?? e.trimIn)-start
            let until=(e.logoUntil ?? end)-start
            let visible="enable='gte(t,\(from))*lt(t,\(until))'"
            graph+=";"+video+"[mark]overlay=x=W*\(e.logoX ?? 0.88)-w/2:y=H*\(e.logoY ?? 0.90)-h/2:eof_action=repeat:\(visible)[marked]"
            video="[marked]"; next+=1
        }
        let original = m.audio && !e.mute && (e.music.isEmpty || !e.replaceMusic)
        var originalStream="0:a:0"
        if let backing=e.instrumentalFile, original && !frame {
            args += ["-ss",stamp(start),"-i",backing]
            originalStream="\(next):a:0"; next+=1
        }
        var audio:String?
        if !frame && !e.music.isEmpty {
            args += ["-stream_loop","-1","-ss",stamp(e.musicStartOffset),"-protocol_whitelist","file,pipe","-i",e.music]
            var envelope=""
            if original, let speech=e.speechSpans, !speech.isEmpty {
                // FFmpeg changes the bed gain at speech boundaries on the source clock.
                var changes=[String]()
                var initial=e.musicVolume
                for span in speech where span.end>start && span.at<start+length {
                    let down=max(0,span.at-start-0.08),up=min(length,span.end-start+0.1)
                    if down==0 {initial=e.musicVolume*0.24}
                    else {changes.append("\(down) volume@bed volume \(e.musicVolume*0.24);")}
                    changes.append("\(up) volume@bed volume \(e.musicVolume);")
                }
                if !changes.isEmpty {
                    try changes.joined(separator:"\n").write(to:work.appendingPathComponent("duck.txt"),atomically:true,encoding:.utf8)
                    envelope="asendcmd=f=duck.txt,volume@bed=\(initial)"
                }
            }
            if envelope.isEmpty {envelope="volume=\(e.musicVolume)"}
            if let ranges=e.musicAutomation,!ranges.isEmpty {
                var terms=[String]()
                for r in ranges where r.start<start+length && r.end>start {
                    var gain=String(r.gain)
                    if r.fadeIn>0 {gain+="*clip((t+\(start)-\(r.start))/\(r.fadeIn),0,1)"}
                    if r.fadeOut>0 {gain+="*clip((\(r.end)-t-\(start))/\(r.fadeOut),0,1)"}
                    terms.append("gte(t+\(start),\(r.start))*lt(t+\(start),\(r.end))*(\(gain)-1)")
                }
                if !terms.isEmpty {envelope+=",volume='1+"+terms.joined(separator:"+")+"':eval=frame"}
            }
            graph+=";[\(next):a:0]"+envelope+"[music]"
            if original && e.bedOnly != true {graph+=";[\(originalStream)][music]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.97[audio]";audio="[audio]"} else {audio="[music]"}
        } else if original && !frame {audio=originalStream}
        args += ["-filter_complex",graph,"-map",video]
        if let audio {args += ["-map",audio,"-c:a","aac","-b:a","192k"]} else {args += ["-an"]}
        if frame {args += ["-frames:v","1","-f","image2pipe","-vcodec","mjpeg","pipe:1"]}
        else if let output {
            if proxy {args += ["-threads","2"]}
            args += ["-t",stamp(length),"-c:v","libx264","-preset",proxy ? "ultrafast":"veryfast","-crf",proxy ? "22":"18","-pix_fmt","yuv420p","-movflags","+faststart","-n",output.path]}
        if !frame, let progress {args.insert(contentsOf:["-progress",progress.path+".encoding"],at:0)}
        return try run("ffmpeg",args,work)
    }
}
