(() => {
  'use strict';

  const audioDirectory = new URL('audio/', document.currentScript.src);
  const fixedClips = new Map([
    ['you found all the pictures great job', 'complete'],
    ['you found all ten pictures great job', 'complete'],
    ["that's right you earned a star", 'correct'],
    ["let's try again", 'try-again'],
    ['try again', 'try-again'],
    ['sound on', 'sound-on'],
    ["let's play again", 'play-again'],
    ["let's practice your words", 'notebook-start'],
    ['you practiced all your words great job', 'notebook-complete'],
    ['word removed', 'notebook-removed'],
    ['your notebook is empty', 'notebook-empty'],
  ]);

  let muted = false;
  let player;
  let active;

  function clipNames(prompt, cue) {
    const line = prompt.toLowerCase().replace(/[‘’]/g, "'")
      .replace(/[!?.,]/g, ' ').replace(/\s+/g, ' ').trim();

    if (fixedClips.has(line)) return [fixedClips.get(line)];
    if (cue === 'correct' || /^yes (?:that's|those are) the .+ you earned a star$/.test(line)) {
      return ['correct'];
    }
    if (cue === 'complete') return ['complete'];

    const question = /^(?:((?:let's )?try again) )?can you find the (.+)$/.exec(line);
    if (question) {
      const label = question[2].normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!label) return [];
      return cue === 'retry' || question[1] ? ['try-again', `find-${label}`] : [`find-${label}`];
    }

    if (cue === 'retry') return ['try-again'];
    return [];
  }

  function clipSource(clip) {
    const source = new URL(`${clip}.mp3`, audioDirectory);
    source.searchParams.set('v', clip.startsWith('notebook-') ? '5' : '4');
    return source.href;
  }

  function finish(request, status) {
    if (active !== request) return;

    active = null;
    request.dispose?.();
    request.resolve({ status });
  }

  function interrupt(status) {
    if (!active) return;

    const request = active;
    finish(request, status);
    player?.pause();
    if (request.utterance) window.speechSynthesis.cancel();
  }

  function speakFallback(request, prompt) {
    if (active !== request) return;

    const synthesis = window.speechSynthesis;
    if (!synthesis || !window.SpeechSynthesisUtterance) {
      finish(request, 'unavailable');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(prompt);
    request.utterance = utterance;
    utterance.lang = 'en-US';
    utterance.rate = 0.88;
    const english = synthesis.getVoices().filter((voice) => /^en[-_]/i.test(voice.lang));
    utterance.voice = english.find((voice) => voice.localService && /^en[-_]us$/i.test(voice.lang))
      ?? english.find((voice) => voice.localService) ?? english[0] ?? null;
    utterance.onend = () => finish(request, 'ended');
    utterance.onerror = () => finish(request, 'unavailable');
    const timer = window.setTimeout(() => {
      finish(request, 'unavailable');
      synthesis.cancel();
    }, 12000);
    request.dispose = () => {
      window.clearTimeout(timer);
      utterance.onend = null;
      utterance.onerror = null;
    };
    try {
      synthesis.speak(utterance);
    } catch {
      finish(request, 'unavailable');
    }
  }

  function playClip(request, index) {
    if (active !== request) return;
    if (index === request.clips.length) {
      finish(request, 'ended');
      return;
    }

    const source = clipSource(request.clips[index]);
    try {
      player ??= new Audio();
      player.src = source;
    } catch {
      speakFallback(request, request.prompt);
      return;
    }
    let waiting = true;

    function ended() {
      if (!waiting || !player.ended || player.currentSrc !== source) return;
      request.dispose();
      playClip(request, index + 1);
    }

    function failed() {
      if (!waiting || active !== request || player.src !== source) return;
      request.dispose();
      player.pause();
      const fallback = index > 0 ? request.prompt.replace(/^.*?can you find/i, 'Can you find') : request.prompt;
      speakFallback(request, fallback);
    }

    const timer = window.setTimeout(failed, 12000);
    request.dispose = () => {
      waiting = false;
      window.clearTimeout(timer);
      player.removeEventListener('ended', ended);
      player.removeEventListener('error', failed);
    };

    player.addEventListener('ended', ended);
    player.addEventListener('error', failed);
    try {
      Promise.resolve(player.play()).catch(failed);
    } catch {
      failed();
    }
  }

  function play(prompt, cue) {
    interrupt('canceled');
    if (muted) return Promise.resolve({ status: 'muted' });
    if (typeof prompt !== 'string' || !prompt.trim()) return Promise.resolve({ status: 'unavailable' });

    return new Promise((resolve) => {
      const request = { prompt, resolve, clips: clipNames(prompt, cue) };
      active = request;
      try {
        if (request.clips.length) playClip(request, 0);
        else speakFallback(request, prompt);
      } catch {
        finish(request, 'unavailable');
      }
    });
  }

  window.WordAudio = {
    play,
    stop() {
      interrupt('canceled');
    },
    mute(value) {
      muted = Boolean(value);
      if (muted) interrupt('muted');
    },
    get muted() {
      return muted;
    },
  };
})();
