"""Recreate the selected offline read. Run from the repo root with a path
to the full-length WAV. Pass the model directory and qwen-tts executable
as two additional arguments to synthesise a new continuous take.
The five cut points are for this performance only. Recheck them by ear
after synthesising on a different CPU before replacing the in-game bank.
"""
import hashlib, json, os, subprocess, sys, tempfile, wave
from pathlib import Path

root = Path('public/assets/homecoming')
wav = Path(sys.argv[1])
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {HOME_LINES} from './src/homecoming-script.js';console.log(JSON.stringify(HOME_LINES))"]))
take=' ... '.join(line['text'] for line in lines).replace('Dunwich','Dunnitch')
recipe = {
    "engine": "Qwen3-TTS 1.7B VoiceDesign, Apache 2.0. CPU, offline, no reference voice.",
    "runtime": "https://github.com/ServeurpersoCom/qwentts.cpp/tree/f7e9ad57e01b2fb6a3f55785d683e09a19cc0153",
    "source": "https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/tree/b7ee2e8c7459c3bea99da23e3d178125a7d1713c",
    "model": "qwen-talker-1.7b-voicedesign-Q4_K_M.gguf",
    "modelSHA256": "7605ed0cc5e72059f27468c27f70c070e05d1cc0c7b1c76bfb9cba717a59eee3",
    "codec": "qwen-tokenizer-12hz-Q8_0.gguf",
    "codecSHA256": "1883beeed99348fc35e23dd225e9082f93f6f8c109330a33d935baa8acdbfd94",
    "language": "English", "seed": 843, "maxNew": 394,
    "instruction": "A distinctly elderly British male voice with a thick non-rhotic regional English accent from the English countryside. Sounds 80 years old, a shaky, thin and slightly raspy tenor, breathy, a trace of a gentle smile. His accent is pronounced, colloquial British English. Speaks very slowly with many hesitations, thinking aloud on a long drive. Soft and friendly, ordinary, wonderfully human.",
    "text": take
}
if len(sys.argv)==4:
    folder, binary = map(Path,sys.argv[2:])
    for key in ('model','codec'):
        if sha(folder/recipe[key])!=recipe[key+'SHA256']:
            raise ValueError('Unexpected '+key+' weights')
    if wav.exists():
        raise FileExistsError('Choose a new WAV file for this take')
    subprocess.run([binary,'--model',folder/recipe['model'],'--codec',folder/recipe['codec'],
                    '--instruct',recipe['instruction'],'--lang',recipe['language'],
                    '--max-new',str(recipe['maxNew']),'--seed',str(recipe['seed']),'-o',wav],
                   env={**os.environ,'OMP_NUM_THREADS':'4'},input=take+'\n',text=True,check=True)
    print('Listen to the new take and confirm each cut before running again with just the WAV path.')
    sys.exit(0)
with wave.open(str(wav)) as stream:
    duration=stream.getnframes()/stream.getframerate()
    if abs(duration-17.6)>.02:
        raise ValueError('Edit points are for the approved 17.6 second performance')
recipe['takeSHA256']=sha(wav)
recipe['files']={}
def ff(*args):
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args],check=True)

cuts = [(0,2.12,.99),(2.135,6.08,1),(6.095,9.54,1),(9.58,15.975,.99),(15.99,17.6,1)]
with tempfile.TemporaryDirectory() as work:
    for line, (start,end,pacing) in zip(lines,cuts,strict=True):
        name = line['id']
        dest = root/(name+'.mp3')
        length = line['seconds']
        chain = (f'highpass=f=65,lowpass=f=9300,atempo={pacing},'
                 f'loudnorm=I=-22:TP=-3:LRA=8,aresample=24000,'
                 f'afade=t=in:d=0.008,apad,atrim=duration={length},afade=t=out:st={length-.05}:d=0.05')
        ff('-ss',str(start),'-to',str(end),'-i',str(wav),'-af',chain,
           '-ar','24000','-ac','1','-b:a','80k',str(dest))
        recipe['files'][name]={'text':line['text'],'seconds':length,'cut':[start,end],
                                'tempo':pacing,'sha256':sha(dest)}
    playlist = Path(work)/'clips.txt'
    playlist.write_text(''.join("file '"+str((root/(line['id']+'.mp3')).resolve())+"'\n" for line in lines))
    ff('-f','concat','-safe','0','-i',str(playlist),'-b:a','96k','public/review/west-reach/voice.mp3')
(root/'voice.json').write_text(json.dumps(recipe,indent=2,ensure_ascii=False)+'\n')
