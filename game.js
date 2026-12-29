'use strict';

const pictureChoices = [
  [1, 0, 2], [3, 0, 1], [2, 5, 4],
  [1, 3, 5], [0, 5, 4], [5, 3, 2]
];

const elements = Object.fromEntries([
  'question', 'kicker', 'kicker-icon', 'hero-action', 'action-label', 'action-icon',
  'sound-switch', 'sound-label', 'sound-icon', 'star-bank', 'star-count',
  'round-topic', 'round-grid', 'replay-round', 'pictures-label', 'round-progress',
  'round-label', 'progress-pips', 'picture-grid', 'round-rewards', 'topic-grid',
  'retry-dialog', 'retry-action', 'retry-prompt', 'status'
].map(id => [id, document.getElementById(id)]));

const progressKey = 'word-sprouts-progress-v1';
const pluralWords = new Set(['grapes', 'blocks', 'pants', 'shoes', 'socks', 'gloves', 'boots', 'shorts']);
const completionMessage = 'You found all six pictures! Great job!';
const topicButtons = new Map();
const quiz = restoreProgress();
let topic = topics.find(option => option.id === quiz.topic);
let lastChoice = null;

function isIndex(value, length) {
  return Number.isInteger(value) && value >= 0 && value < length;
}

function restoreProgress() {
  let saved;
  let legacyStars = 0;
  try {
    legacyStars = Number(localStorage.getItem('word-sprouts-stars'));
    saved = JSON.parse(localStorage.getItem(progressKey));
  } catch {
    // The game can open with a fresh session if stored data is unavailable.
  }

  const stars = saved?.stars ?? legacyStars;
  return {
    stars: Number.isSafeInteger(stars) && stars >= 0 ? stars : 0,
    topic: topics.some(option => option.id === saved?.topic) ? saved.topic : topics[0].id,
    progress: Object.fromEntries(topics.map(({ id, rounds }) => {
      const record = saved?.progress?.[id];
      const selected = isIndex(record?.selected, rounds.length) ? record.selected : 0;
      const roundsState = rounds.map((words, index) => {
        const stored = record?.rounds?.[index];
        const question = isIndex(stored?.question, words.length) ? stored.question : 0;
        const lastQuestion = question === words.length - 1;
        let phase = 'question';
        if (stored?.phase === 'correct' || (stored?.phase === 'complete' && lastQuestion)) {
          phase = lastQuestion ? 'complete' : 'correct';
        }
        return {
          question,
          phase,
          order: isIndex(stored?.order, 3) ? stored.order : index % 3,
          finished: stored?.finished === true || phase === 'complete'
        };
      });
      return [id, { selected, rounds: roundsState }];
    }))
  };
}

function saveProgress() {
  try {
    localStorage.setItem(progressKey, JSON.stringify(quiz));
  } catch {
    // The current session still keeps its stars and round progress.
  }
}

function icon(name, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

function picture(word, detail) {
  const image = document.createElement('img');
  image.className = 'item-art';
  image.alt = '';
  image.draggable = false;
  image.addEventListener('error', () => {
    const fallback = document.createElement('span');
    fallback.className = 'emoji-fallback';
    fallback.textContent = detail;
    fallback.setAttribute('aria-hidden', 'true');
    image.replaceWith(fallback);
  }, { once: true });
  image.src = './assets/' + word.replaceAll(' ', '-') + '.webp';
  return image;
}

function swatch(color) {
  const sample = document.createElement('span');
  sample.className = 'swatch';
  sample.style.setProperty('--swatch', color);
  sample.setAttribute('aria-hidden', 'true');
  return sample;
}

function topicProgress() {
  return quiz.progress[topic.id];
}

function state() {
  const progress = topicProgress();
  return progress.rounds[progress.selected];
}

function wordsInRound() {
  return topic.rounds[topicProgress().selected];
}

function target() {
  return wordsInRound()[state().question][0];
}

function targetPhrase() {
  return topic.id === 'colors' ? 'the color ' + target() : 'the ' + target();
}

function questionText() {
  return 'Can you find ' + targetPhrase() + '?';
}

function canAdvanceRound() {
  return topicProgress().selected + 1 < topic.rounds.length;
}

function speak(prompt, cue) {
  window.WordAudio?.play(prompt, cue);
}

function speakCurrentPicture() {
  const { phase } = state();
  if (phase === 'question') speak(questionText());
  if (phase === 'correct') speak(correctResponse(), 'correct');
  if (phase === 'complete') speak(completionMessage, 'complete');
}

function renderStarBank() {
  const label = quiz.stars === 1 ? 'star' : 'stars';
  elements['star-count'].textContent = String(quiz.stars);
  elements['star-bank'].querySelector('.star-label').textContent = label;
  elements['star-bank'].setAttribute('aria-label', quiz.stars + ' ' + label);
}

function celebrateStar() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const bankStar = elements['star-bank'].querySelector('.star-icon');
  const bankBox = bankStar.getBoundingClientRect();
  const flight = document.createElement('div');
  flight.className = 'star-flight';
  flight.setAttribute('aria-hidden', 'true');
  flight.append(icon('star', 'icon flying-star'));
  for (let sparkle = 1; sparkle <= 4; sparkle += 1) {
    flight.append(icon('spark', 'flight-spark flight-spark-' + sparkle));
  }
  document.body.append(flight);

  if (!flight.animate) {
    flight.remove();
    return;
  }

  const origin = flight.getBoundingClientRect();
  const x = bankBox.left + bankBox.width / 2 - origin.left - origin.width / 2;
  const y = bankBox.top + bankBox.height / 2 - origin.top - origin.height / 2;
  const landingScale = bankBox.width / flight.offsetWidth;
  const motion = (scale, angle = 0, left = 0, top = 0) =>
    'translate(-50%, -50%) translate(' + left + 'px, ' + top + 'px) rotate(' + angle + 'deg) scale(' + scale + ')';

  const animation = flight.animate([
    { offset: 0, transform: motion(0.36, -16), opacity: 0, easing: 'cubic-bezier(.18,.72,.24,1.25)' },
    { offset: 0.24, transform: motion(1.08, 8), opacity: 1, easing: 'ease-in-out' },
    { offset: 0.51, transform: motion(1, -4), opacity: 1, easing: 'cubic-bezier(.42,0,.78,.64)' },
    { offset: 0.84, transform: motion(0.36, 12, x * 0.72, y * 0.85), opacity: 1 },
    { offset: 0.92, transform: motion(landingScale, 0, x, y), opacity: 1 },
    { offset: 1, transform: motion(landingScale, 0, x, y), opacity: 0 }
  ], { duration: 1050, fill: 'both' });

  animation.finished.then(() => {
    bankStar.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.35) rotate(-10deg)' },
      { transform: 'scale(1)' }
    ], { duration: 260, easing: 'ease-out' });
  }).catch(() => {}).finally(() => flight.remove());
}

function renderSound() {
  const muted = window.WordAudio?.muted === true;
  elements['sound-switch'].setAttribute('aria-pressed', String(!muted));
  elements['sound-label'].textContent = muted ? 'Sound off' : 'Sound on';
  elements['sound-icon'].setAttribute('href', muted ? '#i-mute' : '#i-sound');
}

function renderHero() {
  const { phase } = state();
  let firstLine = 'Can you find';
  let secondLine = targetPhrase() + '?';
  let kicker = 'Listen and play';
  let kickerIcon = 'sound';
  let action = 'Hear the question';
  let actionIcon = 'sound';

  if (phase === 'correct') {
    firstLine = 'You found it!';
    secondLine = (pluralWords.has(target()) ? 'Those are ' : 'That’s ') + targetPhrase() + '!';
    kicker = '+1 star';
    kickerIcon = 'star';
    action = 'Next picture';
    actionIcon = 'arrow';
  }
  if (phase === 'complete') {
    firstLine = 'You did it!';
    secondLine = 'Six stars!';
    kicker = 'Round ' + (topicProgress().selected + 1) + ' complete';
    kickerIcon = 'star';
    action = canAdvanceRound() ? 'Next round' : 'Play again';
    actionIcon = canAdvanceRound() ? 'arrow' : 'repeat';
  }

  const accent = document.createElement('span');
  accent.id = 'question-accent';
  accent.textContent = secondLine;
  elements.question.replaceChildren(firstLine + ' ', document.createElement('br'), accent);
  elements.kicker.textContent = kicker;
  elements['kicker-icon'].setAttribute('href', '#i-' + kickerIcon);
  elements['action-label'].textContent = action;
  elements['action-icon'].setAttribute('href', '#i-' + actionIcon);
}

function renderProgress() {
  const { question, phase } = state();
  const completed = phase === 'complete';
  const words = wordsInRound();
  const label = (question + 1) + ' of ' + words.length;

  elements['round-label'].textContent = label;
  elements['round-progress'].setAttribute('aria-label', completed ? 'All pictures found' : 'Picture ' + label);
  const pips = words.map((_, index) => {
    const pip = document.createElement('span');
    pip.className = 'pip';
    if (index < question || (index === question && phase !== 'question')) {
      pip.classList.add('is-done');
    } else if (index === question) {
      pip.classList.add('is-active');
    }
    return pip;
  });
  elements['progress-pips'].replaceChildren(...pips);
}

function renderPictures() {
  const { question, phase, order } = state();
  const complete = phase === 'complete';
  const grid = elements['picture-grid'];

  grid.hidden = complete;
  elements['round-rewards'].hidden = !complete;
  elements['replay-round'].hidden = !complete || !canAdvanceRound();
  elements['pictures-label'].textContent =
    complete ? 'Your stars' : phase === 'correct' ? 'Picture found' : 'Tap the right picture';
  if (complete) {
    grid.replaceChildren();
    return;
  }

  const indices = pictureChoices[question];
  const words = wordsInRound();
  const buttons = indices.map((_, position) => {
    const index = indices[(position + order) % indices.length];
    const [word, detail] = words[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'picture-choice';
    button.setAttribute('aria-label', word);
    button.append(topic.id === 'colors' ? swatch(detail) : picture(word, detail));
    button.disabled = phase !== 'question';
    if (phase === 'correct' && index === question) {
      button.classList.add('is-correct');
      const stamp = document.createElement('span');
      stamp.className = 'answer-stamp';
      stamp.append(icon('check'));
      button.append(stamp);
    }
    button.addEventListener('click', () => pick(index, button));
    return button;
  });
  grid.replaceChildren(...buttons);
}

function renderRoundPicker() {
  const { selected, rounds } = topicProgress();
  for (const [index, button] of Array.from(elements['round-grid'].children).entries()) {
    button.setAttribute('aria-pressed', String(index === selected));
    button.querySelector('.round-check').hidden = !rounds[index].finished;
  }
}

function renderRound() {
  renderHero();
  renderPictures();
  renderProgress();
  renderRoundPicker();
}

function correctResponse() {
  const confirmation = pluralWords.has(target()) ? 'Those are ' : "That's ";
  return 'Yes! ' + confirmation + targetPhrase() + '! You earned a star!';
}

function pick(index, button) {
  const current = state();
  if (current.phase !== 'question') return;

  if (index !== current.question) {
    lastChoice = button;
    elements['retry-prompt'].textContent = questionText();
    elements['retry-dialog'].showModal();
    speak('Try again! ' + questionText(), 'retry');
    return;
  }

  const complete = current.question === wordsInRound().length - 1;
  current.phase = complete ? 'complete' : 'correct';
  if (complete) current.finished = true;
  quiz.stars += 1;
  saveProgress();
  renderStarBank();
  renderRound();

  const response = complete ? completionMessage : correctResponse();
  elements.status.textContent = response;
  elements['hero-action'].focus({ preventScroll: true });
  speak(response, complete ? 'complete' : 'correct');
  celebrateStar();
}

function topicArt(option) {
  const art = document.createElement('span');
  art.className = 'topic-art';
  art.setAttribute('aria-hidden', 'true');
  art.style.setProperty('--chip', option.chip);
  if (option.icon) {
    art.append(picture(...option.rounds[0].find(([word]) => word === option.icon)));
  } else {
    const samples = document.createElement('span');
    samples.className = 'topic-colors';
    for (const [, color] of option.rounds[0].slice(0, 4)) {
      const sample = document.createElement('i');
      sample.style.backgroundColor = color;
      samples.append(sample);
    }
    art.append(samples);
  }
  return art;
}

function renderTopic() {
  for (const [id, button] of topicButtons) {
    button.setAttribute('aria-pressed', String(id === topic.id));
  }
  elements['round-topic'].replaceChildren(topicArt(topic), topic.name);
  renderRound();
}

function createTopics() {
  for (const option of topics) {
    const button = document.createElement('button');
    button.className = 'topic-button';
    button.type = 'button';
    button.append(topicArt(option), option.name);
    button.addEventListener('click', () => {
      topic = option;
      quiz.topic = option.id;
      saveProgress();
      renderTopic();
      elements['round-topic'].scrollIntoView({ block: 'nearest' });
      elements['hero-action'].focus({ preventScroll: true });
      speakCurrentPicture();
    });
    elements['topic-grid'].append(button);
    topicButtons.set(option.id, button);
  }
}

function selectRound(index) {
  topicProgress().selected = index;
  saveProgress();
  renderRound();
  speakCurrentPicture();
}

function createRoundControls() {
  topic.rounds.forEach((_, index) => {
    const button = document.createElement('button');
    button.className = 'round-control';
    button.type = 'button';
    const check = document.createElement('span');
    check.className = 'round-check';
    check.setAttribute('aria-hidden', 'true');
    check.append(icon('check'));
    button.append('Round ' + (index + 1), check);
    button.addEventListener('click', () => selectRound(index));
    elements['round-grid'].append(button);
  });
}

function replayRound() {
  const current = state();
  current.phase = 'question';
  current.question = 0;
  current.order = (current.order + 1) % pictureChoices[0].length;
  saveProgress();
  renderRound();
  elements['hero-action'].focus({ preventScroll: true });
  speak(questionText());
}

elements['hero-action'].addEventListener('click', () => {
  const current = state();
  if (current.phase === 'complete') {
    if (canAdvanceRound()) {
      selectRound(topicProgress().selected + 1);
    } else {
      replayRound();
    }
    return;
  }

  if (current.phase === 'correct') {
    current.phase = 'question';
    current.question += 1;
    saveProgress();
    renderRound();
  } else if (window.WordAudio?.muted) {
    window.WordAudio.mute(false);
    renderSound();
  }
  speak(questionText());
});

elements['replay-round'].addEventListener('click', replayRound);

elements['sound-switch'].addEventListener('click', () => {
  if (!window.WordAudio) return;
  window.WordAudio.mute(!window.WordAudio.muted);
  renderSound();
  if (!window.WordAudio.muted) {
    speak(state().phase === 'question' ? questionText() : 'Sound on.');
  }
});

elements['retry-action'].addEventListener('click', () => {
  elements['retry-dialog'].close();
  lastChoice?.focus({ preventScroll: true });
  speak(questionText());
});

elements['retry-dialog'].addEventListener('cancel', () => {
  window.WordAudio?.stop();
});

createTopics();
createRoundControls();
renderTopic();
renderStarBank();
renderSound();
