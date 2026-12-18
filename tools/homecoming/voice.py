"""Run voice.py NEW_DIRECTORY MODEL_DIRECTORY QWEN_TTS to record.
Run voice.py DIRECTORY after auditioning the takes to edit the five lines.
Check boundaries by ear when changing render hardware or CPU build.
"""
import hashlib, json, os, subprocess, sys, wave
from pathlib import Path

root = Path('public/assets/homecoming')
work = Path(sys.argv[1])
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {HOME_LINES} from './src/homecoming-script.js';console.log(JSON.stringify(HOME_LINES))"]))
take=' ... '.join(line['text'] for line in lines).replace('Dunwich','Dunnitch')
recipe = {
    "engine": "Qwen3-TTS 1.7B VoiceDesign and Base, Apache 2.0. Offline CPU. Reference from the original synthetic character only.",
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
# The lead-ins and replies are direction for the actor. Never play them in the car.
recipe.update({
    "base": "qwen-talker-1.7b-base-Q4_K_M.gguf",
    "baseSHA256": "ea393ebaf2167ea23ce9fc18b093822851358a950d7075cd47ab4f6ce23e887d",
    "reference": [6.093, 15.952],
    "transcript": "Do you ever miss a place while you're still there? I used to sit in my kitchen looking out at the garden, and feel terribly homesick.",
    "takes": {
        "167": {"temperature": .90, "prompt": "Ah, there you are. Going towards Dunnitch? Oh, good. God, I haven't been in one of these in years. Do you ever miss a place, while you're still there? I used to sit in my kitchen, looking out at the garden, and feel terribly homesick. Never understood that. Anyway, you're all right just here."},
        "938": {"temperature": .99, "prompt": "Ah, lovely. God, I haven't been in one of these in years. No, you're fine. I can get it. It's just... do you ever miss a place while you're still there? It's daft, isn't it?"},
        "321": {"temperature": .95, "prompt": "You know, I used to sit in my kitchen. Looking out at the garden. And feel terribly homesick. Never understood that. No. This'll do. Just on the left. Cheers."}
    }
})

def ff(*args):
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args],check=True)

wav = work/'qwen-843.wav'
if len(sys.argv)==4:
    folder, binary = map(Path,sys.argv[2:])
    for key in ('model','codec','base'):
        if sha(folder/recipe[key])!=recipe[key+'SHA256']:
            raise ValueError('Unexpected '+key+' weights')
    work.mkdir(parents=True, exist_ok=False)
    def speak(model, seed, limit, out, text, *options):
        subprocess.run([binary,'--model',folder/recipe[model],'--codec',folder/recipe['codec'],
                        *options,'--lang',recipe['language'],'--max-new',str(limit),
                        '--seed',str(seed),'-o',out],env={**os.environ,'OMP_NUM_THREADS':'4'},
                       input=text+'\n',text=True,check=True)
    speak('model',recipe['seed'],recipe['maxNew'],wav,take,'--instruct',recipe['instruction'])
    start,end = recipe['reference']
    ff('-ss',str(start),'-to',str(end),'-i',wav,'-ar','24000',work/'elder.wav')
    (work/'elder.txt').write_text(recipe['transcript']+'\n')
    for seed, info in recipe['takes'].items():
        speak('base',seed,380,work/(seed+'.wav'),info['prompt'],'--ref-wav',work/'elder.wav',
              '--ref-text',work/'elder.txt','--temp',str(info['temperature']))
    print('Listen to the reads and check the cut points before running with just the directory.')
    sys.exit(0)

recipe['takeSHA256']=sha(wav)
recipe['referenceSHA256']=sha(work/'elder.wav')
recipe['files']={}
for seed,info in recipe['takes'].items():
    info['sha256']=sha(work/(seed+'.wav'))

# Keep the inhale before his question. Fixed gain only. No retiming, pitch
# manipulation or compressor. Pad to the existing performance clock.
cuts = [('167',2.27,4.13,-1.5),('938',1.46,4.92,0),('938',8.30,11.74,0),
        ('321',1.02,7.31,0),('321',7.36,9.21,-2)]
inputs=[]
for line, (seed,start,end,gain) in zip(lines,cuts,strict=True):
    name = line['id']
    dest = root/(name+'.mp3')
    length = line['seconds']
    src = work/(seed+'.wav')
    with wave.open(str(src)) as stream:
        if start<0 or not 0<end-start<=length or end>stream.getnframes()/stream.getframerate():
            raise ValueError('Check edit points for '+name)
    chain = (f'highpass=f=65,volume={gain}dB,afade=t=in:d=0.015,'
             f'afade=t=out:st={end-start-.045}:d=0.045,apad,atrim=duration={length}')
    ff('-ss',str(start),'-to',str(end),'-i',src,'-af',chain,
       '-ar','24000','-ac','1','-b:a','80k',dest)
    recipe['files'][name]={'text':line['text'],'seconds':length,'seed':int(seed),
                            'cut':[start,end],'gainDb':gain,'sha256':sha(dest)}
    inputs.extend(['-i',dest])

# Shorter silences for the off-road audition only.
pauses = [.55,1.32,.93,.96,.0]
mix = ''.join(f'[{i}:a]apad=pad_dur={p}[a{i}];' for i,p in enumerate(pauses))
mix += ''.join(f'[a{i}]' for i in range(len(lines)))+f'concat=n={len(lines)}:v=0:a=1'
ff(*inputs,'-filter_complex',mix,'-b:a','96k','public/review/west-reach/voice.mp3')
(root/'voice.json').write_text(json.dumps(recipe,indent=2,ensure_ascii=False)+'\n')
