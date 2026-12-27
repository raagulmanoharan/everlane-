// Absolute active time prevents a 30-minute solar lap while the interview
// is still in progress. Feed the usual climate targets so the real gust,
// wetness, drying, fog and shelter transitions continue to operate.
// Seconds, solar day fraction, rain, overcast, mist, wind, warmth.
const weather=[
  [0,.35,.616,.95,.59,.25,.01],
  [300,.39,.597,.91,.58,.25,.02],
  [660,.458,.53,.85,.46,.31,.06],
  [900,.502,.543,.87,.53,.32,.03],
  [1200,.553,.39,.91,.48,.40,.025],
  // The clearing at the cinema catches the end of the afternoon. Let
  // the wet ground stay bright for a little longer than the sky.
  [1450,.588,.245,.68,.34,.41,.149],
  [1680,.618,.286,.8,.42,.45,.065],
  [1840,.648,.47,.85,.5,.27,.03],
  [2120,.68,.405,.9,.581,.22,.018],
  [2400,.712,.355,.88,.62,.19,.01],
  [2680,.74,.29,.91,.71,.16,0],
  [2880,.749,.244,.735,.59,.16,.084],
  [3000,.754,.26,.906,.675,.12,0],
  [3100,.757,.218,.954,.707,.078,0],
  [3295,.761,.24,.94,.698,.066,0],
  [3400,.765,.21,.95,.76,.05,0]
];
export function bindStoryWeather(environment,state){
  let i=1;
  environment.storyClimate=target=>{
    // Morning is reset while fully obscured. After the credits hand the
    // solar clock back to the ordinary simulation without changing the hour.
    if(state.phase==='continued')return;
    const t=state.blackout||state.reversed?0:state.elapsed;
    while(i>1&&t<weather[i-1][0])--i;
    while(i<weather.length-1&&t>weather[i][0])++i;
    const a=weather[i-1],b=weather[i];
    const u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
    const weight=u*u*(3-2*u);
    const value=k=>a[k]+(b[k]-a[k])*weight;
    target.weatherAmount=value(2);
    if(state.version===7){
      // D3. Let rain drain naturally from the glass before the private
      // recollection. Keep the engine, tyre, road and tunnel beds intact.
      const ramp=(a,b)=>{
        const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
        return x*x*(3-2*x);
      };
      const clear=ramp(2550,2580)*(1-ramp(2700,2750));
      target.weatherAmount+=(.025-target.weatherAmount)*clear;
    }
    target.cloudCover=value(3);
    target.mist=value(4);
    target.wind=value(5);
    target.warmth=value(6);
    return 7+value(1);
  };
}
