// The HEART Whisper runtime launches FFmpeg by name. The Studio bridge supplies its Homebrew path.
import {pathToFileURL} from 'node:url';
const [modulePath,wav,timeout]=process.argv.slice(2);
const {heardWords}=await import(pathToFileURL(modulePath));
const words=await heardWords(wav,{ms:Number(timeout)});
process.stdout.write(JSON.stringify(words));
