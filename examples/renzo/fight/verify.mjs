import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const path = 'out/fight/';
const { frames, fps, clock } = JSON.parse(readFileSync(path + 'timeline.json'));
const { streams } = JSON.parse(
  execFileSync('ffprobe', ['-v', 'error', '-of', 'json', '-show_streams', path + 'rooftop.mp4']),
);
const video = streams.find((s) => s.codec_type === 'video'),
  audio = streams.find((s) => s.codec_type === 'audio');
assert.equal(video.codec_name, 'h264');
assert.equal(video.width, 1920);
assert.equal(video.height, 1080);
assert.equal(video.avg_frame_rate, fps + '/1');
assert.equal(Number(video.nb_frames), frames);
assert.equal(clock.length, frames);
assert.equal(audio.codec_name, 'aac');
assert.equal(Number(audio.sample_rate), 48000);
for (const stream of [audio, video]) assert(Math.abs(Number(stream.duration) - frames / fps) < 1 / fps);
console.log('Verified', frames, 'frames with synchronized audio and video.');
