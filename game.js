'use strict';

const similarWords = [
  ['bus', 'school bus', 'double-decker bus', 'articulated bus', 'trolleybus', 'minibus', 'coach'],
  ['cable car', 'gondola lift', 'chairlift', 'aerial tramway'],
  ['car', 'police car', 'taxi', 'van'],
  ['truck', 'fire truck', 'dump truck', 'ambulance'], ['train', 'subway', 'tram'],
  ['boat', 'ship', 'sailboat', 'canoe', 'rowboat', 'ferry'],
  ['hat', 'cap'], ['shoes', 'sneakers', 'sandals', 'slippers', 'boots'],
  ['coat', 'jacket', 'raincoat'], ['pants', 'jeans', 'shorts', 'overalls'],
  ['shirt', 'sweater', 'hoodie', 'vest'], ['gloves', 'mittens'],
  ['blue', 'navy blue', 'teal', 'turquoise', 'purple', 'lavender'],
  ['green', 'lime green', 'olive green', 'teal'], ['red', 'pink', 'burgundy'],
  ['white', 'gray', 'silver', 'beige', 'cream'], ['square', 'rectangle', 'diamond'],
  ['circle', 'oval', 'ring', 'sphere'], ['spots', 'polka dots'], ['stripes', 'plaid'],
  ['brown', 'gold', 'beige', 'rust'], ['fish', 'shark', 'dolphin'],
  ['bird', 'duck', 'owl', 'eagle', 'parrot', 'sparrow', 'penguin', 'chicken'],
  ['dog', 'puppy', 'poodle', 'beagle', 'dachshund', 'husky'],
  ['cat', 'kitten', 'tabby'], ['horse', 'pony', 'foal'],
  ['bread', 'baguette', 'toast', 'bread roll', 'bun'],
  ['wool', 'yarn', 'thread', 'twine', 'rope'], ['gold', 'brass', 'bronze', 'copper'],
  ['rock', 'pebble'], ['sand', 'snow', 'salt'], ['lake', 'pond', 'ocean'], ['park', 'playground']
];

const elements = Object.fromEntries([
  'question', 'kicker', 'kicker-icon', 'hero-action', 'action-label', 'action-icon',
  'sound-switch', 'sound-label', 'sound-icon', 'star-bank', 'star-count',
  'round-topic', 'round-grid', 'replay-round', 'pictures-label', 'round-progress',
  'round-label', 'progress-pips', 'picture-grid', 'round-rewards', 'topic-grid',
  'retry-dialog', 'retry-action', 'retry-prompt', 'status'
].map(id => [id, document.getElementById(id)]));

const progressKey = 'word-sprouts-progress-v3';
const photoVisitKey = 'word-sprouts-photo-visit-v1';
const completionMessage = 'You found all ten pictures! Great job!';
const topicButtons = new Map();
const quiz = restoreProgress();
let topic = topics.find(option => option.id === quiz.topic);
let lastChoice = null;
let advanceTicket = 0;
let photoVersion = nextPhotoVersion();

function isIndex(value, length) {
  return Number.isInteger(value) && value >= 0 && value < length;
}

function restoreProgress() {
  const saved = readProgress(progressKey);
  const previous = readProgress('word-sprouts-progress-v2') ?? readProgress('word-sprouts-progress-v1');
  const legacyStars = readProgress('word-sprouts-stars') ?? 0;
  const stars = saved?.stars ?? previous?.stars ?? legacyStars;
  const savedTopic = saved?.topic ?? previous?.topic;
  return {
    stars: Number.isSafeInteger(stars) && stars >= 0 ? stars : 0,
    topic: topics.some(option => option.id === savedTopic) ? savedTopic : topics[0].id,
    progress: Object.fromEntries(topics.map(({ id, rounds }) => {
      const record = saved?.progress?.[id];
      const selected = isIndex(record?.selected, rounds.length) ? record.selected : 0;
      const roundsState = rounds.map((words, index) => {
        const stored = record?.rounds?.[index];
        const storedQuestion = isIndex(stored?.question, words.length) ? stored.question : 0;
        const lastQuestion = storedQuestion === words.length - 1;
        const phase = lastQuestion && (stored?.phase === 'complete' || stored?.phase === 'correct')
          ? 'complete' : 'question';
        const question = stored?.phase === 'correct' && !lastQuestion
          ? storedQuestion + 1 : storedQuestion;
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

function readProgress(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function nextPhotoVersion() {
  for (const storageName of ['localStorage', 'sessionStorage']) {
    try {
      const storage = window[storageName];
      const version = storage.getItem(photoVisitKey) === '1' ? '2' : '1';
      storage.setItem(photoVisitKey, version);
      return version;
    } catch {
      // Other storage can still remember the last photo version.
    }
  }
  try {
    const version = history.state?.wordSproutsPhotoVersion === '1' ? '2' : '1';
    history.replaceState({ ...history.state, wordSproutsPhotoVersion: version }, '');
    return version;
  } catch {
    return Math.random() < .5 ? '1' : '2';
  }
}

function photoSource(photoId) {
  return './photos-v4/' + photoId + '--' + photoVersion + '.webp';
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

function picture(word, photoId) {
  const image = document.createElement('img');
  image.className = 'item-art';
  image.alt = '';
  image.draggable = false;
  image.addEventListener('error', () => {
    const fallback = document.createElement('span');
    fallback.className = 'photo-fallback';
    fallback.textContent = word;
    fallback.setAttribute('aria-hidden', 'true');
    image.replaceWith(fallback);
  }, { once: true });
  image.dataset.photoId = photoId;
  image.src = photoSource(photoId);
  return image;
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
  const [word, , spokenLabel] = wordsInRound()[state().question];
  return 'the ' + (spokenLabel ?? word);
}

function questionText() {
  return 'Can you find ' + targetPhrase() + '?';
}

function canAdvanceRound() {
  return topicProgress().selected + 1 < topic.rounds.length;
}

function speak(prompt, cue) {
  return window.WordAudio?.play(prompt, cue);
}

function speakCurrentPicture() {
  const { phase } = state();
  if (phase === 'question') speak(questionText());
  if (phase === 'complete') speak(completionMessage, 'complete');
}

function renderStarBank() {
  const label = quiz.stars === 1 ? 'star' : 'stars';
  elements['star-count'].textContent = String(quiz.stars);
  elements['star-bank'].querySelector('.star-label').textContent = label;
  elements['star-bank'].setAttribute('aria-label', quiz.stars + ' ' + label);
}

function celebrateStar() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return new Promise(resolve => setTimeout(resolve, 400));
  }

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

  return animation.finished.then(() => {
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
    const word = target();
    secondLine = word.charAt(0).toUpperCase() + word.slice(1) + '!';
    kicker = '+1 star';
    kickerIcon = 'star';
  }
  if (phase === 'complete') {
    firstLine = 'You did it!';
    secondLine = 'Ten stars!';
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
  elements['hero-action'].disabled = phase === 'correct';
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

function similarChoice(word, choice) {
  const [first, second] = [word, choice].map(label => label.toLowerCase().replaceAll('-', ' '));
  const [short, long] = first.length <= second.length ? [first, second] : [second, first];
  return long.startsWith(short + ' ') || long.endsWith(' ' + short) ||
    similarWords.some(group => group.includes(word) && group.includes(choice));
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

  const words = wordsInRound();
  const word = words[question][0];
  const nearby = Array.from({ length: words.length - 1 }, (_, index) =>
    (question + index + 1) % words.length);
  const distinct = nearby.filter(index =>
    !similarChoice(word, words[index][0]));
  const candidates = distinct.length >= 2 ? distinct : nearby;
  const distractorStart = (question + order) % candidates.length;
  const choices = [candidates[distractorStart], candidates[(distractorStart + 1) % candidates.length]];
  choices.splice((1 + question + order) % 3, 0, question);
  const buttons = choices.map(index => {
    const [label, slug] = words[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'picture-choice';
    button.setAttribute('aria-label', label);
    button.append(picture(label, slug));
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

function movePastCorrectPicture() {
  const current = state();
  if (current.phase === 'correct') {
    current.phase = 'question';
    current.question += 1;
  }
}

function leaveRound() {
  advanceTicket += 1;
  movePastCorrectPicture();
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

  if (complete) {
    elements.status.textContent = completionMessage;
    elements['hero-action'].focus({ preventScroll: true });
    speak(completionMessage, 'complete');
    celebrateStar();
    return;
  }

  const ticket = ++advanceTicket;
  elements.status.textContent = 'You found ' + targetPhrase() + '! You earned a star.';
  const feedback = speak("That's right!", 'correct');
  const animation = celebrateStar();
  let audioDeadline;
  const timeout = new Promise(resolve => {
    audioDeadline = setTimeout(resolve, 1200);
  });
  const briefFeedback = Promise.race([feedback, timeout])
    .catch(() => {})
    .finally(() => clearTimeout(audioDeadline));

  Promise.all([animation, briefFeedback]).then(() => {
    if (ticket !== advanceTicket || state() !== current || current.phase !== 'correct') return;
    movePastCorrectPicture();
    saveProgress();
    renderRound();
    if (document.activeElement === document.body) {
      elements['hero-action'].focus({ preventScroll: true });
    }
    speak(questionText());
  });
}

function topicArt(option) {
  const art = document.createElement('span');
  art.className = 'topic-art';
  art.setAttribute('aria-hidden', 'true');
  art.style.setProperty('--chip', option.chip);
  const sample = option.rounds.flat().find(([, slug]) => slug === option.icon) ?? option.rounds[0][0];
  art.append(picture(...sample));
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
      leaveRound();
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
  leaveRound();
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
    button.setAttribute('aria-label', 'Round ' + (index + 1));
    button.append(String(index + 1), check);
    button.addEventListener('click', () => selectRound(index));
    elements['round-grid'].append(button);
  });
}

function replayRound() {
  const current = state();
  current.phase = 'question';
  current.question = 0;
  current.order = (current.order + 1) % 3;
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

  if (current.phase === 'correct') return;
  if (window.WordAudio?.muted) {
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

window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  photoVersion = nextPhotoVersion();
  for (const image of document.querySelectorAll('img[data-photo-id]')) {
    image.src = photoSource(image.dataset.photoId);
  }
});

createTopics();
createRoundControls();
renderTopic();
renderStarBank();
renderSound();
