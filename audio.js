(() => {
  'use strict';

  const audioDirectory = new URL('audio/', document.currentScript.src);
  const vocabulary = new Set([
    'apple', 'banana', 'orange', 'strawberry', 'grapes', 'pear',
    'cat', 'dog', 'duck', 'rabbit', 'elephant', 'lion',
    'ball', 'kite', 'teddy bear', 'robot', 'train', 'car',
    'red', 'blue', 'yellow', 'green', 'purple', 'pink',
  ]);
  const fixedClips = new Map([
    ['you found all the pictures great job', 'complete'],
    ['you earned six stars', 'six-stars'],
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

    const question = /^(try again )?can you find the (?:color )?(.+)$/.exec(key);
    if (question && vocabulary.has(question[2])) {
      const type = question[1] ? 'retry' : 'find';
      return `${type}-${question[2].replaceAll(' ', '-')}`;
    }

    const answer = /^yes (?:that's|those are) the (?:color )?(.+) you earned a star$/.exec(key);
    if (answer && vocabulary.has(answer[1])) {
      return `yes-${answer[1].replaceAll(' ', '-')}`;
    }

    return null;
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
      player = new Audio(new URL(`${clip}.mp3`, audioDirectory).href);
      player.play().catch(() => speak(prompt, ticket));
    } else if (['correct', 'retry', 'complete'].includes(cue)) {
      player = new Audio(new URL(`effect-${cue}.mp3`, audioDirectory).href);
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
