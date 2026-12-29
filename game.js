'use strict';

const topics = [
  {
    id: 'fruit', name: 'Fruit', icon: 'apple', chip: '#fce6e2',
    words: [
      ['banana', '🍌'], ['apple', '🍎'], ['orange', '🍊'],
      ['strawberry', '🍓'], ['grapes', '🍇'], ['pear', '🍐']
    ]
  },
  {
    id: 'animals', name: 'Animals', icon: 'cat', chip: '#fcebd9',
    words: [
      ['cat', '🐱'], ['dog', '🐶'], ['duck', '🦆'],
      ['rabbit', '🐰'], ['elephant', '🐘'], ['lion', '🦁']
    ]
  },
  {
    id: 'toys', name: 'Toys', icon: 'teddy bear', chip: '#e5f3ea',
    words: [
      ['ball', '⚽'], ['kite', '🪁'], ['teddy bear', '🧸'],
      ['robot', '🤖'], ['train', '🚂'], ['car', '🚗']
    ]
  },
  {
    id: 'colors', name: 'Colors', chip: '#f0e7ff',
    words: [
      ['red', '#e3454f'], ['blue', '#3c88e6'], ['yellow', '#ffcd36'],
      ['green', '#38a467'], ['purple', '#8b5bce'], ['pink', '#ec72a7']
    ]
  }
];

const choicesByRound = [
  [1, 0, 2], [3, 0, 1], [2, 5, 4],
  [1, 3, 5], [0, 5, 4], [5, 3, 2]
];

const elements = Object.fromEntries([
  'hero', 'question', 'kicker', 'kicker-icon', 'hero-action', 'action-label', 'action-icon',
  'sound-switch', 'sound-label', 'sound-icon', 'star-bank', 'star-count',
  'pictures-label', 'round-progress', 'round-label', 'progress-pips', 'picture-grid',
  'round-rewards', 'topic-grid', 'retry-dialog', 'retry-action', 'retry-prompt', 'status'
].map(id => [id, document.getElementById(id)]));

const progressByTopic = new Map(topics.map(topic => [
  topic.id, { round: 0, phase: 'question', order: 0 }
]));

const starKey = 'word-sprouts-stars';
let topic = topics[0];
let totalStars = readStars();
let lastChoice = null;
const topicButtons = new Map();

function readStars() {
  try {
    const saved = Number(localStorage.getItem(starKey));
    return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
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
  image.src = './assets/' + word.replaceAll(' ', '-') + '.webp';
  image.addEventListener('error', () => {
    const fallback = document.createElement('span');
    fallback.className = 'emoji-fallback';
    fallback.textContent = detail;
    fallback.setAttribute('aria-hidden', 'true');
    image.replaceWith(fallback);
  }, { once: true });
  return image;
}

function swatch(color) {
  const sample = document.createElement('span');
  sample.className = 'swatch';
  sample.style.setProperty('--swatch', color);
  sample.setAttribute('aria-hidden', 'true');
  return sample;
}

function state() {
  return progressByTopic.get(topic.id);
}

function target() {
  return topic.words[state().round][0];
}

function targetPhrase() {
  return topic.id === 'colors' ? 'the color ' + target() : 'the ' + target();
}

function questionText() {
  return 'Can you find ' + targetPhrase() + '?';
}

function speak(prompt, cue) {
  window.WordAudio?.play(prompt, cue);
}

function renderStarBank(animate = false) {
  elements['star-count'].textContent = String(totalStars);
  const label = totalStars === 1 ? 'star' : 'stars';
  elements['star-bank'].querySelector('.star-label').textContent = label;
  elements['star-bank'].setAttribute('aria-label', totalStars + ' ' + label);
  if (animate) {
    const bank = elements['star-bank'];
    bank.classList.remove('is-earned');
    requestAnimationFrame(() => bank.classList.add('is-earned'));
  }
}

function earnStar() {
  totalStars += 1;
  try {
    localStorage.setItem(starKey, String(totalStars));
  } catch {
    // Keep the star total for the current session when storage is unavailable.
  }
  renderStarBank(true);
}

function renderSound() {
  const muted = window.WordAudio?.muted === true;
  elements['sound-switch'].setAttribute('aria-pressed', String(!muted));
  elements['sound-label'].textContent = muted ? 'Sound off' : 'Sound on';
  elements['sound-icon'].setAttribute('href', muted ? '#i-mute' : '#i-sound');
}

function renderHero() {
  const { phase } = state();
  const plural = target() === 'grapes';
  let firstLine = 'Can you find';
  let secondLine = targetPhrase() + '?';
  let kicker = 'Listen and play';
  let kickerIcon = 'sound';
  let action = 'Hear the question';
  let actionIcon = 'sound';

  if (phase === 'correct') {
    firstLine = 'You found it!';
    secondLine = (plural ? 'Those are ' : 'That’s ') + targetPhrase() + '!';
    kicker = '+1 star';
    kickerIcon = 'star';
    action = 'Next picture';
    actionIcon = 'arrow';
  }
  if (phase === 'complete') {
    firstLine = 'You did it!';
    secondLine = 'Six stars!';
    kicker = topic.name + ' complete';
    kickerIcon = 'star';
    action = 'Play again';
    actionIcon = 'repeat';
  }

  const accent = document.createElement('span');
  accent.id = 'question-accent';
  accent.textContent = secondLine;
  elements.question.replaceChildren(firstLine + " ", document.createElement('br'), accent);
  elements.kicker.textContent = kicker;
  elements['kicker-icon'].setAttribute('href', '#i-' + kickerIcon);
  elements['action-label'].textContent = action;
  elements['action-icon'].setAttribute('href', '#i-' + actionIcon);
}

function renderProgress() {
  const { round, phase } = state();
  const completed = phase === 'complete';
  const solved = phase !== 'question';
  const length = topic.words.length;
  const label = completed ? length + ' of ' + length : (round + 1) + ' of ' + length;

  elements['round-label'].textContent = label;
  elements['round-progress'].setAttribute('aria-label', completed ? 'All pictures found' : 'Picture ' + label);
  const pips = topic.words.map((_, index) => {
    const pip = document.createElement('span');
    pip.className = 'pip';
    if (index < round || (index === round && solved)) {
      pip.classList.add('is-done');
    } else if (index === round) {
      pip.classList.add('is-active');
    }
    return pip;
  });
  elements['progress-pips'].replaceChildren(...pips);
}

function renderPictures() {
  const { round, phase, order } = state();
  const complete = phase === 'complete';
  const grid = elements['picture-grid'];

  grid.hidden = complete;
  elements['round-rewards'].hidden = !complete;
  elements['pictures-label'].textContent =
    complete ? 'Your stars' : phase === 'correct' ? 'Picture found' : 'Tap the right picture';
  if (complete) {
    grid.replaceChildren();
    return;
  }

  const indices = choicesByRound[round];
  const buttons = indices.map((_, position) => {
    const index = indices[(position + order) % indices.length];
    const [word, detail] = topic.words[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'picture-choice';
    button.setAttribute('aria-label', word);
    button.append(topic.id === 'colors' ? swatch(detail) : picture(word, detail));
    button.disabled = phase !== 'question';
    if (phase === 'correct' && index === round) {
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

function renderRound() {
  renderHero();
  renderPictures();
  renderProgress();
}

function correctResponse() {
  const confirmation = target() === 'grapes' ? 'Those are ' : "That's ";
  return 'Yes! ' + confirmation + targetPhrase() + '! You earned a star!';
}

function pick(index, button) {
  const current = state();
  if (current.phase !== 'question') return;

  if (index !== current.round) {
    lastChoice = button;
    elements['retry-prompt'].textContent = questionText();
    elements['retry-dialog'].showModal();
    speak('Try again! ' + questionText(), 'retry');
    return;
  }

  earnStar();
  const complete = current.round === topic.words.length - 1;
  current.phase = complete ? 'complete' : 'correct';
  const response = complete
    ? 'You found all the pictures! Great job!'
    : correctResponse();
  renderRound();
  elements.status.textContent = response;
  elements['hero-action'].focus({ preventScroll: true });
  speak(response, complete ? 'complete' : 'correct');
}

function selectTopic(selection) {
  topic = selection;
  for (const [id, button] of topicButtons) {
    button.setAttribute('aria-pressed', String(id === topic.id));
  }
  renderRound();
  if (state().phase === 'question') speak(questionText());
  if (state().phase === 'correct') speak(correctResponse(), 'correct');
  if (state().phase === 'complete') speak('You found all the pictures! Great job!');
}

function createTopics() {
  for (const option of topics) {
    const button = document.createElement('button');
    button.className = 'topic-button';
    button.type = 'button';
    button.setAttribute('aria-pressed', String(option === topic));
    const art = document.createElement('span');
    art.className = 'topic-art';
    art.setAttribute('aria-hidden', 'true');
    art.style.setProperty('--chip', option.chip);

    if (option.icon) {
      art.append(picture(...option.words.find(([word]) => word === option.icon)));
    } else {
      const samples = document.createElement('span');
      samples.className = 'topic-colors';
      for (const [, color] of [option.words[0], option.words[1], option.words[2], option.words[3]]) {
        const sample = document.createElement('i');
        sample.style.backgroundColor = color;
        samples.append(sample);
      }
      art.append(samples);
    }

    button.append(art, option.name);
    button.addEventListener('click', () => selectTopic(option));
    elements['topic-grid'].append(button);
    topicButtons.set(option.id, button);
  }
}

elements['hero-action'].addEventListener('click', () => {
  const current = state();
  if (current.phase === 'correct') {
    current.phase = 'question';
    current.round += 1;
    renderRound();
  } else if (current.phase === 'complete') {
    current.phase = 'question';
    current.round = 0;
    current.order = (current.order + 1) % choicesByRound[0].length;
    renderRound();
  } else if (window.WordAudio?.muted) {
    window.WordAudio.mute(false);
    renderSound();
  }
  speak(questionText());
});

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
renderRound();
renderStarBank();
renderSound();
