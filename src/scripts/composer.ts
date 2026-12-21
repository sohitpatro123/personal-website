import { metadataFor, formatPortfolioDate, contacts, portfolioFacts, profile, sections, toolkit, type PortfolioEntry } from '../data/portfolio';

interface Topic {
  title: string;
  matches: RegExp;
  entryIds: string[];
}

function sectionIds(id: string) {
  return sections.find(section => section.id === id)?.entries.map(entry => entry.id) ?? [];
}

const topics: Topic[] = [
  {
    title: 'Manufactured housing research',
    matches: /\b(housing|hurricane|michael|florida|disaster|displacement|migration|mobility|census|fips|dplyr|household|households)\b|\b(r|data) (pipeline|cleaning)\b/,
    entryIds: ['housing'],
  },
  {
    title: 'Reinforcement learning and soft robots',
    matches: /\b(reinforcement|rl|dismech|robots?|robotics|simulat\w*|snake|alf)\b/,
    entryIds: ['robot'],
  },
  {
    title: 'Memo',
    matches: /\b(memo|suicide|chatbots?|twilio|whisper|vocal|gpt|voice)\b|text to speech/,
    entryIds: ['memo'],
  },
  {
    title: 'Heart disease risk assessor',
    matches: /\b(heart|cardiac|classifier|scikit|accuracy)\b|random forests?|confusion matrix/,
    entryIds: ['heart-risk'],
  },
  {
    title: 'Hackathon organizing',
    matches: /\b(hackathons?|organizer|devpost)\b/,
    entryIds: ['hackathon'],
  },
  {
    title: 'Education',
    matches: /\b(education|schools?|university|college|campus|georgia tech|ohio state|graduate|graduation|coursework|major|study|student)\b/,
    entryIds: sectionIds('education'),
  },
  {
    title: 'Selected projects',
    matches: /\b(projects?|portfolio|built|build|work samples?)\b/,
    entryIds: ['housing', 'robot', ...sectionIds('projects')],
  },
  {
    title: 'Research and experience',
    matches: /\b(experience|research|jobs?|internships?|work|worked|career|ai|ml|machine learning|data science)\b/,
    entryIds: sectionIds('experience'),
  },
];

const entries = new Map(sections.flatMap((section) => section.entries.map((entry) => [entry.id, entry] as const)));
const allEntries = [...entries.values()];
const contactQuery = /\b(contact|email|e mail|linkedin|github|reach|connect|hire|socials?)\b|get in touch/;
const overviewQuery = /^(who (are you|is sohit( patro)?)|tell me about (yourself|sohit( patro)?)|introduce yourself|about (me|you|sohit( patro)?))$/;

function normalize(question: string): string {
  return question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function makeLink(label: string, href: string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.className = 'entry-link';
  link.href = href;
  link.textContent = label;
  return link;
}

function makeCard(entry: PortfolioEntry, showTitle = true): HTMLElement {
  const article = document.createElement('article');
  article.className = 'answer-card liquid-glass';
  const heading = document.createElement('h3');
  heading.textContent = entry.title;
  if (showTitle) article.append(heading);

  if (metadataFor(entry)) {
    const metadata = document.createElement('p');
    metadata.className = 'entry-meta';
    metadata.textContent = metadataFor(entry);
    article.append(metadata);
  }

  if (entry.location || entry.date) {
    const context = document.createElement('p');
    context.className = 'entry-context';
    for (const field of ['location', 'date'] as const) {
      if (!entry[field]) continue;
      const detail = document.createElement('span');
      detail.className = 'entry-' + field;
      detail.textContent = field === 'date' ? formatPortfolioDate(entry[field]) : entry[field];
      context.append(detail);
    }
    article.append(context);
  }

  const summary = document.createElement('p');
  summary.textContent = entry.summary;
  if (entry.summary) article.append(summary);

  if (entry.details?.length) {
    const details = document.createElement('ul');
    details.className = 'entry-description';
    for (const detail of entry.details) {
      const item = document.createElement('li');
      item.textContent = detail;
      details.append(item);
    }
    article.append(details);
  }

  if (entry.techStack?.length) {
    const tools = document.createElement('ul');
    tools.className = 'entry-tech-stack';
    tools.setAttribute('aria-label', 'Tech stack used');
    for (const technology of entry.techStack) {
      const item = document.createElement('li');
      item.textContent = technology;
      tools.append(item);
    }
    article.append(tools);
  }
  for (const link of entry.links ?? []) article.append(makeLink(link.label, link.href));
  return article;
}

function makeContactCard(): HTMLElement {
  const article = document.createElement('article');
  article.className = 'answer-card liquid-glass';
  const heading = document.createElement('h3');
  heading.textContent = 'Contact links';
  const links = document.createElement('ul');

  for (const contact of contacts) {
    const item = document.createElement('li');
    const label = contact.label === 'Email' ? contact.href.replace(/^mailto:/, '') : contact.label;
    item.append(makeLink(label, contact.href));
    links.append(item);
  }

  article.append(heading, links);
  return article;
}

function compose(question: string): { title: string; intro: string; cards: HTMLElement[]; isFallback?: boolean } {
  const normalized = normalize(question);
  const wantsContact = contactQuery.test(normalized);
  const namedEntry = allEntries
    .map(({ id, title }) => ({ id, name: normalize(title) }))
    .filter(({ name }) => name && (normalized === name || (name.length >= 4 && ` ${normalized} `.includes(` ${name} `))))
    .sort((first, second) => second.name.length - first.name.length)[0];
  const addedEntry = namedEntry && entries.get(namedEntry.id);
  if (addedEntry) {
    const cards = [makeCard(addedEntry, false)];
    if (wantsContact) cards.push(makeContactCard());
    return { title: addedEntry.title, intro: '', cards };
  }

  if (/\b(toolkit|tech stack|technologies|skills|languages|tools)\b/.test(normalized)) {
    return {
      title: 'Tech Stack',
      intro: toolkit.join(', '),
      cards: [],
    };
  }

  const topic = topics.find((candidate) => candidate.matches.test(normalized));

  if (topic && topic.entryIds.some(id => entries.has(id))) {
    const cards = topic.entryIds.flatMap((id) => {
      const entry = entries.get(id);
      return entry ? [makeCard(entry, topic.entryIds.length > 1)] : [];
    });
    if (wantsContact) cards.push(makeContactCard());
    const single = topic.entryIds.length === 1 ? entries.get(topic.entryIds[0]) : undefined;
    return { title: single?.title ?? topic.title, intro: '', cards };
  }

  if (wantsContact) {
    return { title: 'Get in touch', intro: 'You can reach me through any of these links.', cards: [makeContactCard()] };
  }

  if (overviewQuery.test(normalized)) {
    const cards = ['georgia-tech', 'housing', 'robot'].flatMap((id) => {
      const entry = entries.get(id);
      return entry ? [makeCard(entry)] : [];
    });
    return { title: profile.name, intro: profile.summary, cards };
  }

  return {
    title: 'That isn’t covered in my portfolio',
    intro: 'Try asking about my experience, projects, tech stack, or how to reach me.',
    cards: [],
    isFallback: true,
  };
}

const experienceView = document.querySelector<HTMLElement>('#experience-view');
const experienceHeading = document.querySelector<HTMLElement>('#experience-heading');
const answerView = document.querySelector<HTMLElement>('#answer-view');
const answerTitle = document.querySelector<HTMLElement>('#answer-title');
const answerIntro = document.querySelector<HTMLElement>('#answer-intro');
const answerResults = document.querySelector<HTMLElement>('#answer-results');
const questionHome = document.getElementById('question-home');
const composer = document.getElementById('ask');
const form = document.querySelector<HTMLFormElement>('#question-form');
const input = document.querySelector<HTMLInputElement>('#question-input');
const fact = document.querySelector<HTMLElement>('#question-fact');
const send = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
const reset = document.querySelector<HTMLButtonElement>('#reset-answer');
const navSearch = document.querySelector<HTMLButtonElement>('.nav-search-toggle');
const navPanel = document.getElementById('nav-search-panel');
const navClose = navPanel?.querySelector<HTMLButtonElement>('.nav-search-close');

if (experienceView && answerView && answerTitle && answerIntro && answerResults && questionHome && composer && form && input && fact && send && reset && navSearch && navPanel && navClose) {
  const closeNavSearch = () => {
    if (navPanel.hidden) return;
    composer.append(form);
    form.classList.add('liquid-glass');
    composer.hidden = false;
    navPanel.hidden = true;
    navSearch.setAttribute('aria-expanded', 'false');
  };

  navSearch.addEventListener('click', () => {
    form.classList.remove('liquid-glass');
    navPanel.insertBefore(form, navClose);
    composer.hidden = true;
    navPanel.hidden = false;
    navSearch.setAttribute('aria-expanded', 'true');
    input.focus({ preventScroll: true });
  });
  const returnToSearchButton = () => {
    closeNavSearch();
    navSearch.focus({ preventScroll: true });
  };
  navClose.addEventListener('click', returnToSearchButton);
  navPanel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      returnToSearchButton();
    }
  });

  const showFact = (previous?: string) => {
    const choices = portfolioFacts.filter((candidate) => candidate !== previous);
    const next = choices[Math.floor(Math.random() * choices.length)];
    input.placeholder = next ?? portfolioFacts[0];
    fact.textContent = input.placeholder;
  };

  const updateSendLabel = () => {
    send.setAttribute('aria-label', input.value.trim() ? 'Send question' : 'Show another fact');
  };

  updateSendLabel();
  const openLocalEditor = () => {
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) ||
        input.value.trim() !== 'SohitUpdateSiteUnlock') return false;

    input.value = '';
    updateSendLabel();
    window.location.assign('http://127.0.0.1:4322/');
    return true;
  };

  input.addEventListener('input', () => {
    if (!openLocalEditor()) updateSendLabel();
  });

  const showAnswer = (question: string) => {
    const answer = compose(question);
    closeNavSearch();
    answerTitle.textContent = answer.title;
    answerIntro.textContent = answer.intro;
    answerIntro.toggleAttribute('data-fallback', answer.isFallback === true);
    answerIntro.hidden = !answer.intro;
    answerResults.replaceChildren(...answer.cards);
    if (composer.parentElement !== answerView) answerView.append(composer);
    experienceView.hidden = true;
    answerView.hidden = false;
    input.value = '';
    updateSendLabel();
    answerTitle.focus({ preventScroll: true });
    answerView.scrollIntoView({ block: 'start' });
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (openLocalEditor()) return;
    const question = input.value.trim();
    if (question) {
      showAnswer(question);
      return;
    }
    input.value = '';
    showFact(input.placeholder);
    input.focus({ preventScroll: true });
  });

  reset.addEventListener('click', () => {
    document.dispatchEvent(new Event('show-portfolio'));
    experienceHeading?.focus({ preventScroll: true });
    document.querySelector('#experience')?.scrollIntoView({ block: 'start' });
  });

  document.addEventListener('show-portfolio', () => {
    closeNavSearch();
    if (composer.parentElement !== questionHome) questionHome.append(composer);
    answerView.hidden = true;
    experienceView.hidden = false;
  });
}
