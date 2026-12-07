// Complete immutable county release.
export const COUNTY_ASSET_ROOT = "/world/releases/269e4d3dd6e0f087daaca5751985195c6e099e3d076385f783816d3592b26800";

// Explicit test selection. Keep the released county for ordinary drives and saved links.
export const COUNTY_CURVED_QA_ROOT = "/world/releases/1f707d6829540341fd7f730d7a2c0cea124e75c742e285b5ff53eb2bcffdbba6";
export function countyReleaseForRequest(params) {
  return params.get('playtest') === 'elsewhere' || (params.has('qa') && params.get('roads') === 'curved')
    ? COUNTY_CURVED_QA_ROOT : COUNTY_ASSET_ROOT;
}
