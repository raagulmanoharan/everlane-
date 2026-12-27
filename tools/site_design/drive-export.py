"""Encode the site review's game frames as individual clips and one captioned reel.

Run after tools/site_design/drive-capture.mjs. Each image is a real sample.
The step between sampled 15 Hz poses determines the displayed speed label.

From the repository root, with Playwright, Chromium, ffmpeg and ffprobe available

    PACKED=1 node tools/site_design/drive-capture.mjs /tmp/site-frames all
    python3 tools/site_design/drive-export.py /tmp/site-frames /tmp/site-clips --reel /tmp/site-review/approaches.mp4

The resulting chapters.json uses exact start times from the frame counts.
"""
import argparse
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

NAMES = {
    'high-pass': 'High Pass',
    'crescent': 'Crescent Water',
    'greyhaven_field': 'Greyhaven',
    'sound': 'The Narrows',
    'west-reach': 'West Reach',
    'dunwich': 'Dunwich',
    'crosstown': 'Crosstown Hill',
    'keeper_pier': 'Mere Lantern Wharf',
    'north_observatory': 'North Meridian Observatory',
    'last_mile_overlook': 'Last Mile Survey Terrace',
    'reservoir_steps': 'Stillwater Gauge House',
    'orchard_screen': 'Orchard Picture Field',
    'departure_court': 'Mere Departure Court',
    'relay_garden': 'Hollow Relay Station',
    'blue_hour_lido': 'Blue Hour Baths',
    'echo_underpass': 'Return Crossing',
    'winter_conservatory': 'Morrow Winter Garden',
    'hollow_grove': 'The Old-Growth Grove',
    'sad_hill': 'Sad Hill Cemetery',
    'last_mile_parking': 'Last Mile parking',
}
FPS = 15


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-nostdin', '-y', '-threads', '1', *args], check=True)


def check_output(path, expected, starts=()):
    command = ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
               'stream=duration,width,height,codec_name,pix_fmt:frame=pts_time,key_frame', '-of', 'json', path]
    data = json.loads(subprocess.check_output(command))
    info, frames = data['streams'][0], data['frames']
    if (len(frames) != expected or
            abs(float(info['duration']) - expected/FPS) > .03 or
            info['codec_name'] != 'h264' or info['pix_fmt'] != 'yuv420p'):
        raise ValueError(f'Unexpected movie format or duration in {path} {info}')
    if any(abs(float(frame['pts_time']) - n/FPS) > .0001 for n, frame in enumerate(frames)):
        raise ValueError(f'Nonuniform frame timing in {path}')
    if any(not frames[n]['key_frame'] for n in starts):
        raise ValueError(f'Chapter cannot start at an independent frame in {path}')
    print(f'{path.name:<29} {expected:>4} frames  {expected/FPS:>5.2f} s  {path.stat().st_size/1e6:.2f} MB', flush=True)


def encode(raw, name, destination, quality):
    stats = json.loads((raw/'stats.json').read_text())
    step, frames = stats['step'], stats['results']
    if (len(frames) != stats['count'] or stats['errors'] or stats['id'] != name
            or stats['renderer']['profile'] != 'desktop' or stats['renderer']['lost']):
        raise ValueError(f'Incomplete or errored game capture in {raw}')
    for i, sample in enumerate(frames):
        if (sample['n'] != stats['start']+i*step or abs(sample['t']*FPS-sample['n']) > 1e-5
                or not sample['tris'] or not sample['draws']):
            raise ValueError(f'Unexpected sample at {name}/{i}')
    label = NAMES[name] + f'   ·   {step}×'
    filters = (
        "drawtext=font='Liberation Sans Bold':fontsize=14:fontcolor=0xfffdf1:"
        f"text='{label}':x=16:y=h-28:box=1:boxcolor=0x091314@0.69:boxborderw=5,"
        'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709'
    )
    ffmpeg('-framerate', str(FPS), '-i', raw/'%04d.jpg', '-frames:v', str(len(frames)),
           '-vf', filters, '-an', '-c:v', 'libx264', '-preset', 'slow', '-threads', '1',
           '-crf', str(quality), '-pix_fmt', 'yuv420p', '-g', '30',
           '-color_primaries', 'bt709', '-colorspace', 'bt709', '-color_trc', 'bt709',
           '-movflags', '+faststart', '-metadata', f'title={label}', destination)
    check_output(destination, len(frames))
    return len(frames)


def join(segments, reel):
    reel.parent.mkdir(parents=True, exist_ok=True)
    starts, frames = [], 0
    with TemporaryDirectory() as staging:
        listing = Path(staging)/'inputs.ffconcat'
        records = ['ffconcat version 1.0']
        for segment, count in segments:
            starts.append(frames)
            frames += count
            link = Path(staging)/segment.name
            link.symlink_to(segment.resolve())
            records += [f'file {link.name}', f'duration {count/FPS:.6f}']
        listing.write_text('\n'.join(records)+'\n')
        ffmpeg('-f', 'concat', '-i', listing, '-an', '-c:v', 'copy', '-movflags', '+faststart',
               '-metadata', 'title=Mere County • Driving the approaches', reel)
    check_output(reel, frames, starts)


def write_index(root, segments, target):
    cursor = 0
    chapters = []
    for path, count in segments:
        site = path.stem
        stats = json.loads((root/site/'stats.json').read_text())
        chapters.append(dict(id=site, name=NAMES[site], start=cursor/FPS, duration=count/FPS,
                             speed=stats['step'], firstFrame=cursor, frames=count))
        cursor += count
    index = dict(fps=FPS, width=stats['width'], height=stats['height'], duration=cursor/FPS, chapters=chapters)
    target.write_text(json.dumps(index, indent=2, ensure_ascii=False)+'\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('captures', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('sites', nargs='*')
    parser.add_argument('--reel', type=Path)
    parser.add_argument('--crf', type=int, default=17)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    clips = []
    for site in args.sites or NAMES:
        if site not in NAMES:
            raise ValueError('Unknown site '+site)
        destination = args.output/(site+'.mp4')
        count = encode(args.captures/site, site, destination, args.crf)
        clips.append((destination, count))
    if args.reel:
        join(clips, args.reel)
        write_index(args.captures, clips, args.reel.with_name('chapters.json'))


if __name__ == '__main__':
    main()
