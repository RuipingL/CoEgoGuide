// CoEgoGuide dataset scenarios: pick a scene type or condition to see minutes of one raw recording.
// Left: the synchronized Human (top) and Dog (bottom) views. Right: the same walk reconstructed in 3-D, driven by the
// video's clock. Assets: static/video/scene_<k>.mp4 + static/data/scene_<k>.{json,bin}.
import { SceneViewer } from './viewer.js?v=14';

const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowMQ = matchMedia('(max-width: 820px)');
const lowEnd = matchMedia('(pointer: coarse)').matches || narrowMQ.matches || (navigator.hardwareConcurrency || 8) <= 4;
const SCN = {
  hbScene: [['street', 'Streets', 104], ['campus', 'Campuses', 57], ['park', 'Parks', 17]],
  hbCond: [['sunny', 'Sunny', 98], ['cloudy', 'Cloudy', 56], ['night', 'Night', 24]]
};
const V = '?v=5';

const video = $('scenVideo'), stage = $('scen3d'), loadEl = $('scenLoad'), cap = $('scenCap');
const seek = $('scenSeek'), timeEl = $('scenTime'), playBtn = $('scenPlay'), cardEl = $('scenClip');
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

for (const id in SCN) {
  $(id).innerHTML = SCN[id].map(([k, name, v]) =>
    `<button type="button" class="hbar" data-k="${k}" data-name="${name}" data-v="${v}" aria-pressed="false"><span>${name}</span><i style="width:${(v / 104 * 100).toFixed(1)}%"></i><b>${v}</b></button>`).join('');
}
const bars = Array.from(document.querySelectorAll('.hbar'));

let viewer = null, cur = null, inView = false, userPaused = reduce, seeking = false;

function pick(b) {
  bars.forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  cur = b.dataset.k;
  cap.textContent = `${b.dataset.name} · ${b.dataset.v} trajectories`;
  video.poster = `static/video/scene_${cur}.jpg${V}`;
  video.src = `static/video/scene_${cur}.mp4${V}`;
  video.preload = inView || viewer ? 'auto' : 'none';
  seek.value = 0; timeEl.textContent = '0:00';
  if (viewer) loadScene();
  maybePlay();
}

async function loadScene() {
  const k = cur;
  loadEl.hidden = false; loadEl.textContent = 'Loading the 3-D view…';
  try {
    const ok = await viewer.load(`static/data/scene_${k}`, video, p => { if (k === cur) loadEl.textContent = `Loading the 3-D view · ${Math.round(p * 100)}%`; });
    if (ok && k === cur) loadEl.hidden = true;
  } catch (e) { console.error(e); loadEl.textContent = 'The 3-D view could not be loaded.'; }
}

function ensureViewer() {
  if (viewer) return;
  try {
    viewer = new SceneViewer(stage, {
      lowEnd, reduce, maxPoints: lowEnd ? 300000 : Infinity, mode: 'follow', observe: cardEl
    });
  } catch (e) { loadEl.textContent = 'The 3-D view needs WebGL.'; return; }
  video.preload = 'auto';
  loadScene();
}

function maybePlay() {
  if (userPaused || !inView) return;
  const p = video.play();
  if (p) p.catch(() => {});
}

// lazy: build the 3-D view shortly before the card scrolls into view; play only while it is visible
new IntersectionObserver(es => { if (es[0].isIntersecting) ensureViewer(); }, { rootMargin: '500px 0px' }).observe(cardEl);
new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView) maybePlay(); else video.pause(); }, { threshold: 0.25 }).observe(cardEl);
document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); else maybePlay(); });

// transport: play / pause, seek bar, time
const syncBtn = () => { const p = video.paused; playBtn.classList.toggle('paused', p); playBtn.setAttribute('aria-label', p ? 'Play' : 'Pause'); };
video.addEventListener('play', syncBtn); video.addEventListener('pause', syncBtn); syncBtn();
playBtn.addEventListener('click', () => {
  if (video.paused) { userPaused = false; inView = true; const p = video.play(); if (p) p.catch(() => {}); }
  else { userPaused = true; video.pause(); }
});
const showTime = () => {
  const d = video.duration || 0;
  if (!seeking && d) seek.value = Math.round(video.currentTime / d * 1000);
  timeEl.textContent = `${fmt(video.currentTime || 0)} / ${d ? fmt(d) : '–'}`;
};
video.addEventListener('timeupdate', showTime); video.addEventListener('loadedmetadata', showTime);
seek.addEventListener('input', () => { seeking = true; const d = video.duration || 0; if (d) { video.currentTime = seek.value / 1000 * d; timeEl.textContent = `${fmt(video.currentTime)} / ${fmt(d)}`; } });
seek.addEventListener('change', () => { seeking = false; });

bars.forEach(b => b.addEventListener('click', () => pick(b)));
pick(bars[0]);
