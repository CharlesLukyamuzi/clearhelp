// Accessible local UI, hash-based article navigation and safe DOM rendering; no remote services.
import { articles, topics, getArticle, getTopic } from './articles.js';
import { searchArticles } from './search.js';
import { setupEscalation } from './escalation.js';
import { setupTensorPass } from './tensorpass.js';
import { tensorpassConfig } from './config.js';

const $ = (selector) => document.querySelector(selector);
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const iconPaths = {
  account: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'm17 11 2 2 4-4'],
  tools: ['m14.7 6.3 3 3', 'M16 3a5 5 0 0 0-5 6L3 17a2.8 2.8 0 0 0 4 4l8-8a5 5 0 0 0 6-5l-4 3-4-4 3-4Z'],
  billing: ['M4 4h16v17l-4-2-4 2-4-2-4 2Z', 'M8 8h8M8 12h6'],
  shield: ['m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z', 'm8 12 3 3 5-6'],
  support: ['M4 13v-1a8 8 0 0 1 16 0v1', 'M4 12H2v6h4v-6H4m16 0h2v6h-4v-6h2m0 6c0 3-4 3-7 3'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M12 7v5l3 2'],
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value);
  for (const path of iconPaths[name]) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    node.setAttribute('d', path); svg.append(node);
  }
  return svg;
}

let activeTopic = 'all';
let showAll = false;
const searchInput = $('#search-input');

function moveTo(id) {
  const target = document.getElementById(id);
  target?.scrollIntoView({ block: 'start' });
  if (target?.hasAttribute('tabindex')) target.focus({ preventScroll: true });
}
function chooseTopic(id) {
  activeTopic = id;
  showAll = true;
  renderResults();
}
function buildTopics() {
  $('#topic-grid').replaceChildren();
  for (const topic of topics) {
    const card = element('button', null, 'topic-card');
    card.type = 'button'; card.dataset.topic = topic.id;
    const badge = element('span', null, 'topic-icon'); badge.append(icon(topic.icon));
    card.append(badge, element('h3', topic.title), element('p', topic.description),
      element('span', `${articles.filter((article) => article.topic === topic.id).length} guides`, 'article-count'));
    card.addEventListener('click', () => { chooseTopic(topic.id); location.hash = '#articles'; moveTo('articles'); });
    $('#topic-grid').append(card);
  }
  for (const topic of [{ id: 'all', title: 'All topics' }, ...topics]) {
    const button = element('button', topic.title, 'filter');
    button.type = 'button'; button.dataset.topic = topic.id;
    button.setAttribute('aria-pressed', String(topic.id === activeTopic));
    button.addEventListener('click', () => chooseTopic(topic.id));
    $('#topic-filters').append(button);
  }
}
function articleCard(article) {
  const card = element('a', null, 'article-card');
  card.href = `#article/${article.id}`;
  const meta = element('span', null, 'read-time'); meta.append(icon('clock'), document.createTextNode(`${article.minutes} min read`));
  card.append(element('span', getTopic(article.topic).title, `tag tag-${article.topic}`),
    element('h3', article.title), element('p', article.summary), meta);
  return card;
}
function renderResults() {
  document.querySelectorAll('.filter').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.topic === activeTopic)));
  let matches;
  let error = '';
  try { matches = searchArticles(searchInput.value, activeTopic); }
  catch (caught) { matches = []; error = caught.message; }
  const searching = Boolean(searchInput.value.trim());
  $('#topics').hidden = searching;
  const filtered = searching || activeTopic !== 'all';
  const visible = showAll || filtered ? matches : matches.slice(0, 6);
  $('#article-grid').replaceChildren(...visible.map(articleCard));
  $('#results-status').textContent = error || (filtered ? `${matches.length} ${matches.length === 1 ? 'guide' : 'guides'} found${activeTopic !== 'all' ? ` in ${getTopic(activeTopic).title}` : ''}${searching ? ` for “${searchInput.value.trim()}”` : ''}.`
    : `Showing ${visible.length} of ${articles.length} guides. Choose a topic or search by symptom.`);
  $('#clear-search').hidden = !filtered;
  $('#empty-state').hidden = matches.length > 0;
  $('#empty-title').textContent = error ? 'Try a shorter search' : 'No matching guides yet';
  $('#empty-message').textContent = error || 'Try fewer words or choose All topics. You can also prepare a support request.';
  $('#show-all').hidden = visible.length >= matches.length;
}
function resetSearch() {
  searchInput.value = ''; activeTopic = 'all'; showAll = true; renderResults();
}

function addSection(parent, title, id, content, className = '') {
  const section = element('section', null, `article-section ${className}`);
  section.id = id; section.tabIndex = -1;
  section.append(element('h2', title), content);
  parent.append(section);
}
function list(items, ordered = false) {
  const node = element(ordered ? 'ol' : 'ul');
  for (const value of items) {
    const item = element('li');
    if (Array.isArray(value)) item.append(element('strong', value[0]), element('p', value[1]));
    else item.textContent = value;
    node.append(item);
  }
  return node;
}
function renderArticle(id) {
  const view = $('#article-view');
  view.replaceChildren();
  const breadcrumb = element('nav', null, 'breadcrumbs');
  breadcrumb.setAttribute('aria-label', 'Breadcrumb');
  const back = element('a', 'All guides'); back.href = '#articles';
  breadcrumb.append(back, element('span', '/'));
  const article = getArticle(id);
  if (!article) {
    const title = element('h1', 'We couldn’t find that guide.'); title.tabIndex = -1;
    view.append(breadcrumb, title, element('p', 'The link may be incomplete. Browse the local guides or prepare a support request.'));
    const help = element('a', 'Prepare a support request', 'button button-primary'); help.href = '#support'; view.append(help);
    title.focus(); document.title = 'Guide not found — ClearHelp'; return;
  }
  breadcrumb.append(element('span', getTopic(article.topic).title));
  const layout = element('div', null, 'article-layout');
  const main = element('article', null, 'article-main');
  const title = element('h1', article.title); title.tabIndex = -1;
  main.append(element('span', getTopic(article.topic).title, `tag tag-${article.topic}`), title,
    element('p', article.summary, 'article-lead'));
  const meta = element('div', null, 'article-meta');
  meta.append(element('span', `${article.minutes} min read`), element('span', 'Fictional ClearHelp guidance'), element('span', 'No sign-in required'));
  main.append(meta);
  addSection(main, 'What’s happening', 'article-problem', element('p', article.problem));
  addSection(main, 'Possible causes', 'article-causes', list(article.causes));
  addSection(main, 'Try these steps', 'article-steps', list(article.steps, true));
  addSection(main, 'What to expect', 'article-outcome', element('p', article.outcome));
  addSection(main, 'When to ask for help', 'article-escalate', element('p', article.escalate));
  addSection(main, 'Include in your request', 'article-include', list(article.include));
  addSection(main, 'Keep it secure', 'article-safety', element('p', article.precaution), 'article-precaution');
  if (article.tensorpass) {
    const context = element('div');
    const source = element('a', 'Official TensorPass documentation'); source.href = article.source;
    source.target = '_blank'; source.rel = 'noopener noreferrer';
    context.append(element('p', article.tensorpass), source);
    addSection(main, 'TensorPass context — documented, not tested live', 'article-tensorpass', context, 'article-context');
  }
  const related = element('section', null, 'related-guides');
  related.append(element('h2', 'Related guides'));
  for (const next of article.related) { const link = element('a', getArticle(next).title); link.href = `#article/${next}`; related.append(link); }
  main.append(related);
  const side = element('aside', null, 'article-sidebar');
  side.append(element('h2', 'On this page'));
  for (const [label, anchor] of [['What’s happening', 'problem'], ['Possible causes', 'causes'], ['Troubleshooting steps', 'steps'],
    ['What to expect', 'outcome'], ['When to ask for help', 'escalate'], ['Keep it secure', 'safety']]) {
    const button = element('button', label); button.type = 'button';
    button.addEventListener('click', () => moveTo(`article-${anchor}`)); side.append(button);
  }
  const help = element('div', null, 'sidebar-help');
  const contact = element('a', 'Prepare a request', 'button button-primary'); contact.href = '#support';
  help.append(element('p', 'Still need a hand? Prepare the details for a support conversation.'), contact); side.append(help);
  layout.append(main, side); view.append(breadcrumb, layout);
  document.title = `${article.title} — ClearHelp`;
  window.scrollTo(0, 0); title.focus({ preventScroll: true });
}
function route() {
  const hash = location.hash;
  const isArticle = hash.startsWith('#article/');
  $('#home-view').hidden = isArticle; $('#article-view').hidden = !isArticle;
  if (isArticle) { renderArticle(hash.slice('#article/'.length)); return; }
  document.title = 'ClearHelp — A clear path back to work';
  if (hash && hash !== '#home') moveTo(hash.slice(1));
  else if (hash === '#home') window.scrollTo(0, 0);
}

buildTopics();
renderResults();
$('#search-form').addEventListener('submit', (event) => { event.preventDefault(); showAll = true; renderResults(); location.hash = '#articles'; moveTo('articles'); });
searchInput.addEventListener('input', () => { showAll = false; renderResults(); });
$('#clear-search').addEventListener('click', () => { resetSearch(); searchInput.focus(); });
$('#reset-results').addEventListener('click', () => { resetSearch(); moveTo('articles'); });
$('#show-all').addEventListener('click', () => {
  const previousCount = $('#article-grid').children.length;
  showAll = true; renderResults();
  $('#article-grid').children[previousCount]?.focus();
});
searchInput.disabled = false; $('#search-submit').disabled = false;
setupEscalation();
setupTensorPass(tensorpassConfig);
window.addEventListener('hashchange', route);
route();
