"""Offline movement reference. No images, audio or model weights in the output.
Usage: python3 tools/homecoming/pose.py input.mp4 pose_landmarker_full.task track.npz
"""
from pathlib import Path
import sys
import hashlib
import cv2
import mediapipe as mp
import numpy as np

source, model, dest = map(Path,sys.argv[1:])
if dest.suffix != '.npz' or dest.exists():
    raise ValueError('Choose a new .npz output file')
if hashlib.sha256(model.read_bytes()).hexdigest() != '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1':
    raise ValueError('Use the pinned Pose Landmarker Full v1 weights')
video = cv2.VideoCapture(str(source))
fps = video.get(cv2.CAP_PROP_FPS)
if not video.isOpened() or fps <= 0:
    raise ValueError('Check the video stream and frame rate')
vision=mp.tasks.vision
options = vision.PoseLandmarkerOptions(
    base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),
    running_mode=vision.RunningMode.VIDEO,num_poses=1)
times,body,screen,confidence=[],[],[],[]
cv2.setNumThreads(1)
with vision.PoseLandmarker.create_from_options(options) as tracker:
    while True:
        ok,pixels=video.read()
        if not ok:
            break
        stamp=round(video.get(cv2.CAP_PROP_POS_MSEC))
        if times and stamp<=times[-1]:
            stamp=max(times[-1]+1,round(len(times)*1000/fps))
        times.append(stamp)
        image=mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(pixels,cv2.COLOR_BGR2RGB))
        result=tracker.detect_for_video(image,stamp)
        if result.pose_landmarks:
            landmarks=result.pose_landmarks[0]
            # Keep raw estimates and their reliability separate. Hidden ankles
            # are not observations and should never override measured contacts.
            body.append([(p.x,p.y,p.z) for p in result.pose_world_landmarks[0]])
            screen.append([(p.x,p.y) for p in landmarks])
            confidence.append([min(p.visibility,p.presence) for p in landmarks])
        else:
            body.append(np.full((33,3),np.nan))
            screen.append(np.full((33,2),np.nan))
            confidence.append(np.zeros(33))
video.release()
scores=np.asarray(confidence,dtype=np.float32)
if not len(times) or not scores.any():
    raise ValueError('No person detected')
np.savez_compressed(dest,ms=times,hip_relative_m=np.asarray(body,dtype=np.float32),
                    frame_xy=np.asarray(screen,dtype=np.float32),confidence=scores)
print(len(times),'frames,',int(np.sum(scores.max(axis=1)>0)),'with a pose')
