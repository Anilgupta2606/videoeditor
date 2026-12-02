import Foundation
import Vision
import ImageIO

private func box(_ rect:CGRect) -> [String:Double] {
    ["x":rect.minX,"y":1-rect.maxY,"w":rect.width,"h":rect.height]
}

private func hasVisibleDetail(_ image: CGImage) -> Bool {
    guard let context=CGContext(data:nil,width:32,height:32,bitsPerComponent:8,bytesPerRow:128,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue),
          let data=context.data else {return true}
    context.draw(image,in:CGRect(x:0,y:0,width:32,height:32))
    let rgb=data.assumingMemoryBound(to:UInt8.self)
    for c in 0..<3 {
        var low=255,high=0
        for i in 0..<1024 {
            let v=Int(rgb[4*i+c]);low=min(low,v);high=max(high,v)
        }
        if high-low>6 {return true}
    }
    return false
}

// Coordinates are normalized to the displayed source with its origin at the top left.
func visualSamples(file:String,times:[Double]) throws -> Data {
    var edit=Edit()
    edit.source=file
    let media=try Renderer.probe(file)
    var samples=[[String:Any]]()
    for time in times.prefix(36) {
        autoreleasepool {
            guard let jpeg=try? Renderer.sourceFrame(edit,media,time),
                  let source=CGImageSourceCreateWithData(jpeg as CFData,nil),
                  let image=CGImageSourceCreateImageAtIndex(source,0,nil) else {return}
            if !hasVisibleDetail(image){samples.append(["at":time,"faces":[],"labels":[],"text":[]]);return}
            let handler=VNImageRequestHandler(cgImage:image)
            let faces=VNDetectFaceRectanglesRequest(), text=VNRecognizeTextRequest()
            let attention=VNGenerateAttentionBasedSaliencyImageRequest(), classes=VNClassifyImageRequest()
            text.recognitionLevel = .fast
            text.usesLanguageCorrection=false
            for request in [faces as VNRequest,text,attention,classes] {try? handler.perform([request])}
            let found=(faces.results ?? []).sorted{$0.boundingBox.width>$1.boundingBox.width}
            var row:[String:Any]=["at":time,"faces":found.prefix(5).map{box($0.boundingBox)}]
            if let subject=found.first?.boundingBox ?? attention.results?.first?.salientObjects?.first?.boundingBox {row["subject"]=box(subject)}
            row["labels"]=(classes.results ?? []).filter{$0.confidence>=0.35}.prefix(3).map{$0.identifier}
            row["text"]=(text.results ?? []).prefix(12).compactMap{line -> [String:Any]? in
                guard let best=line.topCandidates(1).first,best.confidence>=0.4 else{return nil}
                return ["value":String(best.string.prefix(120)),"box":box(line.boundingBox)]
            }
            samples.append(row)
        }
    }
    return try JSONSerialization.data(withJSONObject:samples)
}
