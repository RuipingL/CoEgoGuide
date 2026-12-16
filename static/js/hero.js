// CoEgoGuide hero: one recorded walk (across a street to a bus stop), reconstructed in 3-D. A chase camera follows the
// Dog and Human cameras from behind and above; the viewer runs on its own clock and loops.
import { SceneViewer, horiz } from './viewer.js?v=14';
import * as THREE from 'three';

const $ = id => document.getElementById(id);
const hero = document.querySelector('.hero');
const stage = $('stage');
const loadingEl = $('loading');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowMQ = matchMedia('(max-width: 820px)');
const coarse = matchMedia('(pointer: coarse)').matches;
const lowEnd = coarse || narrowMQ.matches || (navigator.hardwareConcurrency || 8) <= 4;
const SPEED = 1.4;          // playback speed relative to the recording
const HOLD = 2.5;           // seconds to hold the full path before looping

function fail(msg) {
  $('heroPlay').hidden = true;
  loadingEl.textContent = msg || '';
  const img = new Image();
  img.className = 'fallback'; img.alt = ''; img.src = 'static/img/hero_fallback.jpg';
  img.onerror = () => img.remove();
  stage.prepend(img);
}

// ---------------------------------------------------------------- readout card
const qB = $('qB'), qR = $('qR'), qU = $('qU'), qT = $('qT'), qBar = $('qBar'), qHum = $('qHum'), qTrail = $('qTrail');
const dts = document.querySelectorAll('.qcard dt');
const trail = []; let lastTrailT = -1, lastCard = 0;
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const vF = new THREE.Vector3(), vR = new THREE.Vector3(), vH = new THREE.Vector3(), dlt = new THREE.Vector3();
function card(v, now) {
  const st = v.st, t = Math.min(v.t, v.T), T = v.T;
  horiz(st.dqS, vF);
  vR.set(vF.y, -vF.x, 0);
  dlt.subVectors(st.hum, st.dog);
  const back = -dlt.dot(vF), right = dlt.dot(vR), up = dlt.z;
  if (t - lastTrailT > 0.25 || t < lastTrailT) {
    if (t < lastTrailT) trail.length = 0;
    trail.push([right * 40, back * 40]); if (trail.length > 28) trail.shift();
    lastTrailT = t;
  }
  if (now - lastCard < 90) return;
  lastCard = now;
  horiz(st.hqS, vH);
  const ang = Math.atan2(vH.dot(vR), vH.dot(vF)) * 180 / Math.PI;
  const cx = Math.max(-54, Math.min(54, right * 40)), cy = Math.max(-54, Math.min(54, back * 40));
  qHum.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${ang.toFixed(1)})`);
  qTrail.setAttribute('points', trail.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
  dts[0].textContent = back >= 0 ? 'behind' : 'ahead'; qB.textContent = Math.abs(back).toFixed(2) + ' m';
  dts[1].textContent = right >= 0 ? 'right' : 'left'; qR.textContent = Math.abs(right).toFixed(2) + ' m';
  dts[2].textContent = up >= 0 ? 'higher' : 'lower'; qU.textContent = Math.abs(up).toFixed(2) + ' m';
  qT.textContent = `${fmtT(t)} / ${fmtT(Math.ceil(T))}`;
  qBar.style.width = (Math.min(1, t / T) * 100).toFixed(2) + '%';
}

async function main() {
  let viewer;
  try {
    viewer = new SceneViewer(stage, {
      lowEnd, reduce, maxPoints: lowEnd ? 380000 : Infinity, mode: 'follow', observe: hero, speed: SPEED, hold: HOLD,
      viewOffset: (W, H, cam) => {  // desktop: walkers right of the title; phone: centred, above the offset card
        if (narrowMQ.matches) cam.setViewOffset(W, H, W * 0.27, H * 0.2, W, H);
        else cam.setViewOffset(W, H, -W * 0.13, H * 0.23, W, H);
      },
      tags: { dog: $('tagDog'), hum: $('tagHum') }, onFrame: card
    });
  } catch (e) { fail(''); return; }

  // play / pause (auto-moving content needs a pause control); with reduced motion the walk starts paused
  const playBtn = $('heroPlay');
  const syncPlay = () => { playBtn.classList.toggle('paused', viewer.paused); playBtn.setAttribute('aria-label', viewer.paused ? 'Play the walk' : 'Pause the walk'); };
  viewer.paused = reduce; syncPlay();
  playBtn.addEventListener('click', () => { viewer.paused = !viewer.paused; viewer.wake(); syncPlay(); });

  const ok = await viewer.load('static/data/hero', null, p => { loadingEl.textContent = `Loading the recorded walk · ${Math.round(p * 100)}%`; });
  if (!ok) return;

  loadingEl.hidden = true;
  $('tagDog').hidden = false; $('tagHum').hidden = false;
}

main().catch(err => { console.error(err); fail(''); });
