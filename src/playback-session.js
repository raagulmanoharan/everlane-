// On iOS the default Web Audio session can follow the ringer switch even
// with a running context. Request media playback while the game has sound.
// Title rain and the drive overlap for one fade and share the page session.
let owners = 0, session;
export function playbackSession() {
  let owns = false;
  return enabled => {
    if (enabled === owns) return;
    if (enabled) {
      try {
        if (!owners) {
          const audio = globalThis.navigator?.audioSession;
          if (!audio || audio.type !== 'auto') return;
          audio.type = 'playback';
          session = audio;
        }
        owners++;
        owns = true;
      } catch {} // Web Audio still works when session control is restricted.
    } else {
      owns = false;
      if (--owners) return;
      try {
        if (session.type === 'playback') session.type = 'auto';
      } catch {}
      session = null;
    }
  };
}
