// Screenings use the game's text. The shipped asset is clean so the live
// subtitles and accessibility controls remain legible on any screen.
import {CUTS,DIALOGUE} from '../../src/patrol-script.js';

const clock=t=>'0:00:'+t.toFixed(2).padStart(5,'0');
console.log(String.raw`[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Line,DejaVu Sans,23,&H00F1F8FA,&H00F1F8FA,&H7A101818,&H7A101818,0,0,0,0,100,100,0,0,1,1,1.4,2,40,40,48,1
Style: Caller,DejaVu Sans,13,&H00CBDFE9,&H00CBDFE9,&H8B121818,&H88111919,0,0,0,0,100,100,2.5,0,1,.7,.8,2,40,40,78,1
Style: Stock,DejaVu Sans Mono,17,&H00CAE5EE,&H00CAE5EE,&HA1141211,&HA1141211,0,0,0,0,100,100,1.1,0,1,.5,1,1,64,64,52,1
Style: Title,DejaVu Serif,30,&H00E9F2F5,&H00E9F2F5,&HE2141919,&HB0141919,0,0,0,0,100,100,11.6,0,1,0,1,8,0,0,185,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`);
function line(style,start,end,msg){
  console.log(['Dialogue: 0',clock(start),clock(end),style,'',0,0,0,'',msg].join(','));
}
line('Stock',0,CUTS[1],'MERE COUNTY, SUMMER 1978');
for(const [start,end,who,text] of DIALOGUE){
  line('Caller',start,end,who.toUpperCase());
  line('Line',start,end,text);
}
line('Title',CUTS[11]+.15,CUTS[12]-.24,'{\\fad(600,600)}ELSEWHERE');
