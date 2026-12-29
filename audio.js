(() => {
  'use strict';

  const audioDirectory = new URL('audio/', document.currentScript.src);
  const fixedClips = new Map([
    ['you found all six pictures great job', 'complete'],
    ['you found all the pictures great job', 'complete'],
    ['you earned six stars', 'six-stars'],
    ["that's right you earned a star", 'correct'],
    ["let's try again", 'try-again'],
    ['try again', 'try-again'],
    ['sound on', 'sound-on'],
    ["let's play again", 'play-again'],
  ]);

  let muted = false;
  let player;
  let spoken;
  let request = 0;

  function findClip(prompt) {
    const key = prompt.toLowerCase().replace(/[‘’]/g, "'")
      .replace(/[!?.,]/g, ' ').replace(/\s+/g, ' ').trim();

    if (fixedClips.has(key)) return fixedClips.get(key);

    const question = /^(?:((?:let's )?try again) )?can you find the ([a-z]+(?:[ -][a-z]+)*)$/.exec(key);
    if (question) {
      const type = question[1] ? 'retry' : 'find';
      return `${type}-${question[2].replaceAll(' ', '-')}`;
    }

    if (/^yes (?:that's|those are) the [a-z]+(?:[ -][a-z]+)* you earned a star$/.test(key)) {
      return 'correct';
    }

    return null;
  }

  function clipSource(clip) {
    const source = new URL(`${clip}.mp3`, audioDirectory);
    source.searchParams.set('v', '2');
    return source.href;
  }

  function stop() {
    request += 1;
    if (player) {
      player.pause();
      player = null;
    }
    if (spoken) {
      window.speechSynthesis.cancel();
      spoken = null;
    }
  }

  function speak(prompt, ticket) {
    const synthesis = window.speechSynthesis;
    if (ticket !== request || muted || !synthesis || !window.SpeechSynthesisUtterance) {
      return;
    }

    spoken = new SpeechSynthesisUtterance(prompt);
    spoken.lang = 'en-US';
    spoken.rate = 0.87;
    const voices = synthesis.getVoices();
    const english = voices.filter((voice) => /^en[-_]/i.test(voice.lang));
    spoken.voice = english.find((voice) => voice.localService && /^en[-_]us$/i.test(voice.lang))
      ?? english.find((voice) => voice.localService) ?? english[0] ?? null;
    synthesis.speak(spoken);
  }

  function play(prompt, cue) {
    stop();
    if (muted || !prompt) return;

    const ticket = request;
    const clip = findClip(prompt);
    if (clip) {
      player = new Audio(clipSource(clip));
      player.play().catch(() => speak(prompt, ticket));
    } else if (['correct', 'retry', 'complete'].includes(cue)) {
      player = new Audio(clipSource(`effect-${cue}`));
      player.addEventListener('ended', () => speak(prompt, ticket), { once: true });
      player.play().catch(() => speak(prompt, ticket));
    } else {
      speak(prompt, ticket);
    }
  }

  window.WordAudio = {
    play,
    stop,
    mute(value) {
      muted = Boolean(value);
      if (muted) stop();
    },
    get muted() {
      return muted;
    },
  };
})();
