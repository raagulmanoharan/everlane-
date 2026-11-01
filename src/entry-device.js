export function isMobileDevice({userAgent = '', userAgentData, platform = '', maxTouchPoints = 0} = {}) {
  if (userAgentData?.mobile) return true;
  if (/Android|iOS/i.test(userAgentData?.platform || '')) return true;
  if (/Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(userAgent)) return true;
  // iPadOS can identify as desktop Safari. Touch alone must not block Windows
  // laptops, and viewport size must not block narrow desktop browser windows.
  return maxTouchPoints > 1 && (/Mac/i.test(platform) || /Macintosh/i.test(userAgent));
}
