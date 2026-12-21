import {startGlass} from './splash-glass.js';

let glass;
self.onmessage = ({data}) => {
  if (data.canvas) {
    glass=startGlass(data.canvas,data.image,(event,delay)=>self.postMessage({event,delay}));
  }
  glass?.configure(data);
};
