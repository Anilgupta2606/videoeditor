import SwiftUI
import AVKit
import ImageIO
import UniformTypeIdentifiers
import FoundationModels

enum Tool: String, CaseIterable, Identifiable {
    case framing="Frame & trim", titles="Hook & banner", brand="Host & watermark", remove="Remove watermark", audio="Sound", look="Color & detail"
    var id: Self { self }
    var symbol: String { switch self {case .framing:"crop";case .titles:"textformat";case .brand:"person.crop.square";case .remove:"eraser";case .audio:"waveform";case .look:"camera.filters"} }
}
private func hostThumbnail(_ file:String) -> NSImage? {
    guard let source=CGImageSourceCreateWithURL(URL(fileURLWithPath:file) as CFURL,nil),
          let image=CGImageSourceCreateThumbnailAtIndex(source,0,[
            kCGImageSourceCreateThumbnailFromImageAlways:true,
            kCGImageSourceCreateThumbnailWithTransform:true,
            kCGImageSourceThumbnailMaxPixelSize:96
          ] as CFDictionary) else {return nil}
    return NSImage(cgImage:image,size:.zero)
}

private struct PreviewPlayer: NSViewRepresentable {
    let player: AVPlayer
    func makeNSView(context: Context) -> AVPlayerView {
        let view = AVPlayerView()
        view.controlsStyle = .floating
        view.player = player
        return view
    }
    func updateNSView(_ view: AVPlayerView, context: Context) { view.player = player }
    static func dismantleNSView(_ view: AVPlayerView, coordinator: ()) { view.player = nil }
}

enum Selection { case crop, removal }

private func pick(_ types:[UTType] = [.item]) -> URL? {
    let p=NSOpenPanel();p.allowedContentTypes=types;p.canChooseDirectories=false
    return p.runModal() == .OK ? p.url:nil
}
private func save(_ name:String,_ ext:String) -> URL? {
    let p=NSSavePanel();p.nameFieldStringValue=name;p.allowedContentTypes=[UTType(filenameExtension:ext) ?? .data]
    return p.runModal() == .OK ? p.url:nil
}
private func clock(_ value:Double) -> String { String(format:"%02d:%05.2f",Int(value)/60,value.truncatingRemainder(dividingBy:60)) }

actor FrameWorker {
    func image(_ e:Edit,_ m:Media,_ time:Double,original:Bool) throws -> Data {
        try Task.checkCancellation()
        return try original ? Renderer.sourceFrame(e,m,time) : Renderer.render(e,m,from:time,seconds:1,frame:true,output:nil)
    }
}
@MainActor final class Studio: ObservableObject {
    @Published var edit=Edit()
    @Published var media:Media?
    @Published var image:NSImage?
    @Published var position=0.0
    @Published var selection:Selection?
    @Published var tool=Tool.framing
    @Published var message=""
    @Published var busy=""
    @Published var loading=false
    @Published var movie:URL?
    @Published var playerVisible=false
    @Published var recentHosts = (UserDefaults.standard.stringArray(forKey:"studio.hostPictures") ?? []).filter { FileManager.default.isReadableFile(atPath:$0) }
    func rememberHost(_ path:String) {
        guard ["jpeg","jpg","png","heic","webp"].contains(URL(fileURLWithPath:path).pathExtension.lowercased()) else { return }
        recentHosts=Array(([path]+recentHosts.filter{$0 != path}).prefix(4))
        UserDefaults.standard.set(recentHosts,forKey:"studio.hostPictures")
    }
    @Published var topic=""
    @Published var suggestion=""
    @Published var draftBanner=""
    @Published var thinking=false
    @Published var drag:CGRect?
    @Published var player:AVPlayer?
    var renderProcess:Process?
    var cancelled=false
    func cancelRender(){
        cancelled=true
        guard let process=renderProcess,process.isRunning,let script=Bundle.main.url(forResource:"cancel",withExtension:"sh") else{return}
        let stop=Process();stop.executableURL=URL(fileURLWithPath:"/bin/sh");stop.arguments=[script.path,String(process.processIdentifier)]
        try? stop.run()
    }
    let worker=FrameWorker()
    let temp=FileManager.default.temporaryDirectory.appendingPathComponent("heart-studio-"+UUID().uuidString)
    var task:Task<Void,Never>?
    init(){try? FileManager.default.createDirectory(at:temp,withIntermediateDirectories:true)}
    deinit {try? FileManager.default.removeItem(at:temp)}
    func load(_ new:Edit) {
        do {
            for file in [new.source,new.music,new.host] where !file.isEmpty {
                guard file.hasPrefix("/"),FileManager.default.isReadableFile(atPath:file) else {throw StudioError("Media is missing: "+file)}
            }
            let info=try Renderer.probe(new.source)
            edit=new;media=info;position=min(new.trimIn,max(0,info.duration-0.1));selection=nil;image=nil;suggestion="";topic="";message=""
            rememberHost(new.host)
            refresh()
        } catch {message=error.localizedDescription}
    }
    func importVideo(){if let url=pick(){var e=Edit();e.source=url.path;load(e)}}
    func readProject(_ url:URL){
        do{load(try JSONDecoder().decode(Edit.self,from:Data(contentsOf:url)))}catch{message=error.localizedDescription}
    }
    func openProject(){
        guard let url=pick([UTType(filenameExtension:"heartedit") ?? .json]) else{return}
        readProject(url)
    }
    func saveProject(){
        guard let url=save(URL(fileURLWithPath:edit.source).deletingPathExtension().lastPathComponent,"heartedit") else{return}
        do{try JSONEncoder().encode(edit).write(to:url,options:.atomic);message="Project saved."}catch{message=error.localizedDescription}
    }
    func refresh(){
        task?.cancel()
        guard let m=media else{return}
        let e=edit, time=position, original=selection != nil
        loading=true
        task=Task {
            do{
                try await Task.sleep(for:.milliseconds(150))
                let data=try await worker.image(e,m,time,original:original)
                try Task.checkCancellation()
                guard let frame=NSImage(data:data) else{throw StudioError("No frame was available at this time.")}
                image=frame;loading=false
            }catch{if !Task.isCancelled{message=error.localizedDescription;loading=false;image=nil}}
        }
    }
    func doRender(preview:Bool){
        guard media != nil, busy.isEmpty else{return}
        let e=edit
        let destination:URL
        if preview { destination=temp.appendingPathComponent(UUID().uuidString+".mp4") }
        else {
            guard let url=save(URL(fileURLWithPath:e.source).deletingPathExtension().lastPathComponent+" — edited","mp4") else{return}
            guard ![e.source,e.music,e.host].contains(where:{URL(fileURLWithPath:$0).resolvingSymlinksInPath()==url.resolvingSymlinksInPath()}) else{message="Choose a new file for your export.";return}
            destination=url
        }
        let stage=destination.deletingLastPathComponent().appendingPathComponent(".heart-"+UUID().uuidString+".mp4")
        let time=preview ? position:e.trimIn
        cancelled=false
        busy=preview ? "Rendering preview…":"Exporting video…"
        if e.aiFill == true && e.removal != nil { busy += " Applying local AI fill frame by frame." };message=""
        let progress=temp.appendingPathComponent(UUID().uuidString+".progress")
        let monitor=Task {
            while !Task.isCancelled {
                try? await Task.sleep(for:.seconds(1))
                guard !Task.isCancelled else {return}
                if let update=try? String(contentsOf:progress,encoding:.utf8), !update.isEmpty {busy=update}
            }
        }
        Task {
            defer{renderProcess=nil;monitor.cancel();try? FileManager.default.removeItem(at:progress);busy="";try? FileManager.default.removeItem(at:stage)}
            do{
                guard let binary=Bundle.main.url(forResource:"StudioWorker",withExtension:nil) else {throw StudioError("Missing render worker.")}
                let config=temp.appendingPathComponent(UUID().uuidString+".json")
                defer {try? FileManager.default.removeItem(at:config)}
                try JSONEncoder().encode(e).write(to:config)
                let process=Process(), errors=Pipe()
                process.executableURL=binary;process.arguments=[preview ? "preview":"export",config.path,String(time),stage.path,progress.path]
                process.standardError=errors;renderProcess=process
                if cancelled {throw StudioError("Render cancelled.")}
                try process.run()
                let detail=await Task.detached {let data=errors.fileHandleForReading.readDataToEndOfFile();process.waitUntilExit();return String(decoding:data,as:UTF8.self)}.value
                if cancelled {throw StudioError("Render cancelled.")}
                guard process.terminationStatus==0 else{throw StudioError(detail)}
                if FileManager.default.fileExists(atPath:destination.path) {
                    _ = try FileManager.default.replaceItemAt(destination,withItemAt:stage)
                }else{ try FileManager.default.moveItem(at:stage,to:destination) }
                if preview {movie=destination;player=AVPlayer(url:destination);playerVisible=true}
                else{message="Exported "+destination.lastPathComponent;NSWorkspace.shared.activateFileViewerSelecting([destination])}
            }catch{message=error.localizedDescription}
        }
    }
    func suggest(){
        if topic.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {topic=URL(fileURLWithPath:edit.source).deletingPathExtension().lastPathComponent}
        guard SystemLanguageModel.default.availability == .available else{message="On-device writing requires Apple Intelligence enabled and its model downloaded. You can enter both titles below.";return}
        let subject=topic
        thinking=true
        Task{
            defer{thinking=false}
            do{
                let session=LanguageModelSession(instructions:"Write a curious opening hook of at most twelve words and a short banner of at most six words for a video. Ground both in the supplied subject. No invented facts.")
                let fields = ["hook","banner"].map { DynamicGenerationSchema.Property(name:$0,schema:.init(type:String.self)) }
                let schema = try GenerationSchema(root:.init(name:"Titles",properties:fields),dependencies:[])
                let response = try await session.respond(to:subject,schema:schema)
                suggestion = try response.content.value(String.self,forProperty:"hook")
                draftBanner = try response.content.value(String.self,forProperty:"banner")
            }catch{message=error.localizedDescription}
        }
    }
}


struct StudioView: View {
    @StateObject private var s=Studio()
    private let accent=Color(red:0.52,green:0.92,blue:0.75)
    var body:some View {
        VStack(spacing:0) {
            HStack(spacing:14){
                Image(systemName:"slider.horizontal.3").foregroundStyle(accent)
                Text("HEART Studio").font(.title3.weight(.semibold))
                Divider().frame(height:18)
                Text(s.media == nil ? "Untitled project":URL(fileURLWithPath:s.edit.source).lastPathComponent).foregroundStyle(.secondary).lineLimit(1)
                Spacer()
                Button("Import video",systemImage:"plus"){s.importVideo()}.keyboardShortcut("i")
                Menu {Button("Open project…"){s.openProject()};Button("Save project…"){s.saveProject()}.disabled(s.media==nil)} label:{Image(systemName:"folder")}.fixedSize().accessibilityLabel("Project files")
                Button("Export MP4",systemImage:"square.and.arrow.up"){s.doRender(preview:false)}.buttonStyle(.borderedProminent).tint(accent).foregroundStyle(.black).disabled(s.media==nil)
            }.padding(.horizontal,20).frame(height:58)
            Divider()
            HStack(spacing:0){
                VStack(alignment:.leading,spacing:6){
                    ForEach(Tool.allCases){tool in Button {s.tool=tool;s.selection=nil} label:{
                        Label(tool.rawValue,systemImage:tool.symbol).frame(maxWidth:.infinity,alignment:.leading).padding(9)
                    }.buttonStyle(.plain).background(tool==s.tool ? accent.opacity(0.13):.clear,in:RoundedRectangle(cornerRadius:7)).foregroundStyle(tool==s.tool ? accent:Color.primary)}
                    Spacer()
                }.padding(10).frame(width:178)
                Divider()
                VStack(spacing:12){
                    if s.media == nil {
                        Spacer();Image(systemName:"film.stack").font(.system(size:44)).foregroundStyle(accent)
                        Text("Import your footage").font(.title2.bold())
                        Button("Choose video…"){s.importVideo()};Button("Open saved project…"){s.openProject()}.buttonStyle(.link);Spacer()
                    }else{
                        HStack{Text(s.selection == nil ? "Edited frame":"Source frame · drag to select").font(.headline);Spacer()
                            if s.loading{ProgressView().controlSize(.small)}
                        }
                        monitor
                        HStack{Text(clock(s.position)).monospacedDigit();Slider(value:$s.position,in:0...max(0.01,(s.media?.duration ?? 1)-0.1)).accessibilityLabel("Source playhead");Text(clock(s.media?.duration ?? 0)).foregroundStyle(.secondary).monospacedDigit()}
                        HStack{Text("\(s.media!.width) × \(s.media!.height)").foregroundStyle(.secondary);Spacer()
                            Button("Play edited preview",systemImage:"play.fill"){s.doRender(preview:true)}.help("Play up to six seconds from the playhead")
                        }
                    }
                }.padding(18).frame(maxWidth:.infinity,maxHeight:.infinity).background(Color(white:0.075))
                Divider()
                ScrollView{VStack(alignment:.leading,spacing:16){
                    Text(s.tool.rawValue).font(.title3.bold())
                    inspector
                }.padding(18).frame(maxWidth:.infinity,alignment:.leading)}.frame(width:282).disabled(s.media==nil)
            }
            Divider()
            HStack{if !s.busy.isEmpty{ProgressView().controlSize(.small);Text(s.busy)}else{Text(s.message.isEmpty ? "On this Mac":s.message).textSelection(.enabled)};Spacer()}.font(.callout).foregroundStyle(.secondary).padding(.horizontal,16).frame(minHeight:32)
        }.frame(minWidth:890,minHeight:560).preferredColorScheme(.dark).disabled(!s.busy.isEmpty)
        .overlay(alignment:.bottomTrailing){if !s.busy.isEmpty {Button("Cancel render"){s.cancelRender()}.padding(.trailing,16)}}
        .onOpenURL{url in
            if url.pathExtension.lowercased()=="heartedit" {s.readProject(url)}
            else if url.isFileURL {var e=Edit();e.source=url.path;s.load(e)}
        }
        .onChange(of:s.edit){s.refresh()}.onChange(of:s.position){s.refresh()}.onChange(of:s.selection){s.refresh()}
        .sheet(isPresented:$s.playerVisible,onDismiss:{s.player?.pause();s.player=nil;if let url=s.movie{try? FileManager.default.removeItem(at:url)};s.movie=nil}){
            VStack{if let player=s.player {PreviewPlayer(player:player).frame(minWidth:500,minHeight:420)};Button("Done"){s.playerVisible=false}.keyboardShortcut(.defaultAction)}.padding().onAppear{s.player?.play()}
        }
    }
    private var monitor: some View {
                        GeometryReader{geo in
                            ZStack{
                                RoundedRectangle(cornerRadius:8).fill(Color.black)
                                if let image=s.image {
                                    let scale=min(geo.size.width/image.size.width,geo.size.height/image.size.height)
                                    let size=CGSize(width:image.size.width*scale,height:image.size.height*scale)
                                    ZStack(alignment:.topLeading){
                                        Image(nsImage:image).resizable()
                                        if let r=s.drag {Rectangle().stroke(accent,lineWidth:2).background(accent.opacity(0.16)).frame(width:r.width,height:r.height).offset(x:r.minX,y:r.minY)}
                                    }.frame(width:size.width,height:size.height).contentShape(Rectangle()).gesture(DragGesture(minimumDistance:3).onChanged{v in
                                        guard s.selection != nil && !s.loading else{return}
                                        s.drag=CGRect(x:min(v.startLocation.x,v.location.x),y:min(v.startLocation.y,v.location.y),width:abs(v.translation.width),height:abs(v.translation.height)).intersection(CGRect(origin:.zero,size:size))
                                    }.onEnded{_ in
                                        defer{s.drag=nil};guard let r=s.drag,r.width>4,r.height>4,let mode=s.selection else{return}
                                        let box=Region(x:r.minX/size.width,y:r.minY/size.height,w:r.width/size.width,h:r.height/size.height)
                                        if mode == .crop{s.edit.crop=box}else{s.edit.removal=box;s.edit.removalEnabled=false;s.edit.removalStart=0;s.edit.removalEnd=0}
                                        s.selection=nil
                                    })
                                }
                            }
                        }
    }
    @ViewBuilder var inspector:some View {
        switch s.tool{
        case .framing:
            Picker("Format",selection:$s.edit.framing){ForEach(["Original","9:16 fill","9:16 fit","9:16 fit (blurred background)"],id:\.self){Text($0)}}
            Button("Make Short from playhead",systemImage:"rectangle.portrait"){
                let end=s.media?.duration ?? 0
                s.edit.trimIn=min(s.position,max(0,end-0.1));s.edit.trimOut=min(end,s.edit.trimIn+180);s.edit.framing="9:16 fill"
                s.message="Vertical edit ready. Adjust the trim or crop, then continue editing."
            }
            selector("crop",.crop,present:s.edit.crop != nil){s.edit.crop=nil}
            Divider();Text("Trim").font(.headline)
            Button("Set start at "+clock(s.position)){s.edit.trimIn=s.position}
            Button("Set end at "+clock(s.position)){s.edit.trimOut=s.position}
            Text(clock(s.edit.trimIn)+" – "+clock(s.edit.trimOut>0 ? s.edit.trimOut:s.media?.duration ?? 0)).monospacedDigit()
            Button("Reset trim"){s.edit.trimIn=0;s.edit.trimOut=0}
        case .titles:
            TextField("Video subject for AI",text:$s.topic)
            Button(s.thinking ? "Writing…":"Suggest hook and banner",systemImage:"sparkles"){s.suggest()}.disabled(s.thinking)
            if !s.suggestion.isEmpty {Text(s.suggestion);Text(s.draftBanner).foregroundStyle(.secondary);Button("Use suggestion"){s.edit.hook=s.suggestion;s.edit.banner=s.draftBanner;s.suggestion=""}}
            Divider();Text("Opening hook").font(.headline);TextField("Hook text",text:$s.edit.hook,axis:.vertical)
            Stepper("Duration  \(s.edit.hookSeconds,specifier:"%.1f") s",value:$s.edit.hookSeconds,in:0.5...20,step:0.5)
            Text("Banner").font(.headline);TextField("Banner text",text:$s.edit.banner,axis:.vertical)
            Text("The banner appears after the hook. Clear either field to remove it.").foregroundStyle(.secondary)
        case .brand:
            Text("Host overlay").font(.headline);asset($s.edit.host,"Choose host image or video")
            if s.recentHosts.isEmpty { Text("Choose your host picture once to keep it in suggestions.").foregroundStyle(.secondary) }
            else {
                Text("Suggested host pictures").font(.subheadline)
                ForEach(s.recentHosts,id:\.self){path in
                    Button { s.edit.host=path } label:{
                        HStack {
                            if let image=hostThumbnail(path){ Image(nsImage:image).resizable().scaledToFit().frame(width:42,height:42) }
                            Text(URL(fileURLWithPath:path).lastPathComponent).lineLimit(1)
                        }
                    }
                }
            }
            Divider();Text("Watermark").font(.headline);TextField("Channel name or handle",text:$s.edit.watermark)
            Text("Watermark opacity")
            Slider(value:Binding(get:{s.edit.watermarkOpacity ?? 0.32},set:{s.edit.watermarkOpacity=$0}),in:0.05...1)
            if !s.edit.watermark.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {
                Text(s.loading ? "Applying watermark…" : s.image == nil ? "Preview unavailable" : "Watermark at bottom right").foregroundStyle(.secondary)
            }
        case .remove:
            Text("Pause on a frame that shows the watermark, then draw around it.").foregroundStyle(.secondary)
            Toggle("AI fill on this Mac",isOn:Binding(get:{s.edit.aiFill ?? false},set:{s.edit.aiFill=$0}))
            selector("watermark",.removal,present:s.edit.removal != nil){s.edit.removal=nil}
            if s.edit.removal != nil {
                Text(s.edit.removalEnabled == false ? "Area selected. Set a range or apply to the whole clip." : "Removal applied.")
                Button("Set start here"){s.edit.removalStart=s.position;s.edit.removalEnabled=false}
                Button("Apply through playhead"){if s.position>s.edit.removalStart{s.edit.removalEnd=s.position;s.edit.removalEnabled=true}else{s.message="Move the playhead past the start."}}
                Text(clock(s.edit.removalStart)+" – "+clock(s.edit.removalEnd>0 ? s.edit.removalEnd:s.media?.duration ?? 0)).monospacedDigit()
                Button("Apply to whole clip"){s.edit.removalEnabled=true;s.edit.removalStart=0;s.edit.removalEnd=0}
            }
        case .audio:
            Toggle("Mute original audio",isOn:$s.edit.mute)
            Divider();Text("Music track").font(.headline);asset($s.edit.music,"Choose audio file")
            if !s.edit.music.isEmpty {Toggle("Replace original audio",isOn:$s.edit.replaceMusic);Text("Music volume  \(Int(s.edit.musicVolume*100))%");Slider(value:$s.edit.musicVolume,in:0...1).accessibilityLabel("Music volume")}
        case .look:
            Picker("Grade",selection:$s.edit.grade){ForEach(Renderer.gradeNames,id:\.self){Text($0)}}
            Toggle("Sharpen detail",isOn:$s.edit.sharpen)
            Divider();Picker("Resolution",selection:$s.edit.resolution){ForEach(["Source","Full HD","4K"],id:\.self){Text($0)}}
            Text("Full HD and 4K resize the short side to 1080 or 2160 pixels with Lanczos scaling.").foregroundStyle(.secondary)
        }
    }
    func selector(_ name:String,_ mode:Selection,present:Bool,clear:@escaping ()->Void)->some View {
        VStack(alignment:.leading,spacing:8){Button(s.selection==mode ? "Cancel selection":"Draw "+name+" area",systemImage:"viewfinder"){s.selection = s.selection==mode ? nil:mode}
            if present {Button("Clear selection",action:clear)}}
    }
    func asset(_ value:Binding<String>,_ title:String)->some View{
        VStack(alignment:.leading,spacing:8){Button(title){ if let url=pick(){value.wrappedValue=url.path;if title=="Choose host image or video"{s.rememberHost(url.path)}} }
            if !value.wrappedValue.isEmpty{Text(URL(fileURLWithPath:value.wrappedValue).lastPathComponent).font(.callout);Button("Remove"){value.wrappedValue=""}}}
    }
}
@main struct HeartStudioApp:App {
    var body:some Scene {WindowGroup("HEART Studio"){StudioView()}.defaultSize(width:1180,height:740)}
}
