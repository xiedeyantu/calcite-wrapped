'use strict';
const $ = selector => document.querySelector(selector);
const {art, users, year, demo} = report;
const repo = 'https://github.com/apache/calcite';
const profiles = Object.values(users).sort((a,b) => (b.merged+b.reviewed) - (a.merged+a.reviewed));
const lookup = new Map(profiles.map(person => [person.login.toLowerCase(), person]));
const esc = text => String(text).replace(/[&<>"']/g, ch =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
const icon = name => icons[name];
const image = file => art['art/' + file + '.png'];
const number = n => n.toLocaleString('en-US');
const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const awards = {
  first: ['First Brick', 'Merge your first pull request of the year.'],
  jira: ['JIRA Hunter', 'Merge a pull request with a [CALCITE-1234] issue key in its title.'],
  optimizer: ['Optimizer Wizard', 'Change an optimizer rule in core/src/main/java/org/apache/calcite/rel/rules/.'],
  parser: ['SQL Parser Master', 'Change a file in core/src/main/codegen/ or babel/.'],
  bug: ['Bug Squasher', 'Merge a pull request with a bug label or a linked JIRA bug.'],
  night: ['Night Owl', 'Author a commit between 00:00 and 04:59 UTC in one of your merged pull requests.'],
  reviewer: ['Code Guardian', 'Review at least 10 different pull requests this year.']
};

let current;
let toastTimer;
function notify(text) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3500);
}

function avatar(person, lazy = false) {
  const src = art[person.avatar] || person.avatar || image('mark');
  return `<img class="avatar" alt="" loading="${lazy ? 'lazy' : 'eager'}" crossorigin="anonymous" src="${esc(src)}">`;
}
document.addEventListener('error', event => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.src !== image('mark')) img.src = image('mark');
}, true);

function userURL(login) {
  const url = new URL(location.href);
  url.hash = '';
  url.search = new URLSearchParams({user: login});
  return url.href;
}

function qr(login) {
  const code = qrcode(0, 'M');
  // Local filesystem paths should never appear in a shared image.
  const local = location.protocol === 'file:';
  const projectURL = demo ? repo : repo + '/pulls?q=is%3Apr+author%3A' + encodeURIComponent(login);
  code.addData(local ? projectURL : userURL(login));
  code.make();
  return `<div class="qr">${code.createSvgTag({cellSize:4, margin:16, scalable:true})}
    <span>${local ? (demo ? 'Apache Calcite' : 'View PRs') : 'View wrapped'}</span></div>`;
}

function stats(p) {
  const metrics = [
    ['git-merge','PRs merged',number(p.merged),'mint',p.months.map(m=>m[0])],
    ['message-square-code','PRs reviewed',number(p.reviewed),'blue',p.months.map(m=>m[1])],
    ['calendar-days','Active months',`${p.activeMonths}<small> / 12</small>`,'lilac',p.months.map(([m,r])=>Number(m+r>0))],
    ['code-xml','Lines changed',`<span class="mint">+${number(p.additions)}</span> <span class="pink">−${number(p.deletions)}</span>`,'peach']
  ];
  return metrics.map(([symbol,label,value,tone,bars]) => {
    const spark = bars ? `<div class="spark ${tone}" aria-hidden="true">${bars.map(v =>
      `<i style="height:${Math.max(7,100*v/Math.max(1,...bars))}%" class="${v?'':'zero'}"></i>`).join('')}</div>` : '';
    return `<div class="metric">
      <div class="label"><span class="${tone}">${icon(symbol)}</span>${label}</div>
      <div class="value"><strong class="${!bars && (number(p.additions)+number(p.deletions)).length>15?'dense':''}">${value}</strong>${spark}</div></div>`;
  }).join('');
}

function chart(data, mode='all') {
  const months = data.map(([a,b]) => [mode==='reviewed'?0:a,mode==='merged'?0:b]);
  const max = Math.max(1,...months.map(([a,b])=>a+b));
  const step = Math.ceil(max/4);
  const ceiling = step*4;
  const grid = Array.from({length:5}, (_,i) =>
    `<div class="tick" style="bottom:${25*i}%"><span>${i*step}</span></div>`).join('');
  const columns = months.map(([a,b],i) =>
    `<div class="month" tabindex="0" role="img" aria-label="${monthNames[i]}, ${a} merged, ${b} reviewed">
      <div class="stack" style="height:${100*(a+b)/ceiling}%">
        <i class="merged" style="flex:${a}"></i><i class="reviewed" style="flex:${b}"></i>
      </div>
      <span class="axis">${monthNames[i]}</span>
      <div class="detail"><b>${monthNames[i]} ${year}</b>
        ${mode!=='reviewed'?`<span class="mint">${a} merged</span>`:''}
        ${mode!=='merged'?`<span class="blue">${b} reviewed</span>`:''}
      </div>
    </div>`).join('');
  return `<div class="plot">${grid}${columns}</div>`;
}

function ranking(people) {
  return people.length ? people.map((p,i) =>
    `<div class="rank"><span class="position">${i+1}</span>${avatar(p)}
      <span class="handle">${esc(p.login)}</span><b>${p.count}</b></div>`).join('')
    : '<p class="empty">No approvers this year.</p>';
}

function badges(p) {
  return Object.entries(awards).map(([id,[label]]) => {
    const earned = p.badges.includes(id);
    return `<button data-award="${id}" class="award ${earned?'':'locked'}" title="${label} · ${earned?'Unlocked':'Locked'}">
      <span><img src="${image(id)}" alt="">${earned?'':icon('lock-keyhole')}</span>${label}</button>`;
  }).join('');
}

function firstBrick(pr) {
  if (!pr) return '<p class="empty">No merged PRs this year.</p>';
  const date = new Date(pr.mergedAt).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'});
  const label = `#${pr.number}`;
  return `<div class="pr">
    ${demo ? `<b>${label}</b>` : `<a href="${repo}/pull/${pr.number}" target="_blank" rel="noopener">${label} ${icon('arrow-up-right')}</a>`}
    <span>${date}</span></div><p title="${esc(pr.title)}">${esc(pr.title)}</p>`;
}

function summary(p) {
  return `<div class="wrap">
    <div class="hero">
      <h1>Calcite Wrapped <span>${year}</span></h1>
      <div class="identity">${avatar(p)}
        <div><div class="name"><strong>@${esc(p.login)}</strong>${demo?'<small>Demo data</small>':''}</div>
          <p>${p.since ? 'Contributor since ' + p.since : 'PR reviewer · ' + year}</p>
        </div>
      </div>
    </div>
    <div class="stats">${stats(p)}</div>
    <div class="analytics">
      <section class="activity">
        <div class="heading"><h2>${icon('chart-no-axes-column')}Monthly activity</h2>
          <div class="legend">
            <button data-series="merged" aria-pressed="true"><i></i>Merged</button>
            <button data-series="reviewed" aria-pressed="true"><i></i>Reviewed</button>
          </div>
        </div>
        <div class="chart">${chart(p.months)}</div>
      </section>
      <section class="approvers">
        <div class="heading"><h2>${icon('users')}My PR approvers</h2>
          <button class="more" aria-label="View all approvers and counting rules" title="View all approvers and counting rules">${icon('info')}</button>
        </div>
        <div class="ranks">${ranking(p.approvers.slice(0,5))}</div>
      </section>
    </div>
    <section class="achievements">
      <div class="heading"><h2>${icon('trophy')}Achievements</h2>
        <div class="progress"><b>${p.badges.length}</b> / ${Object.keys(awards).length} unlocked</div>
      </div>
      <div class="awards">${badges(p)}</div>
    </section>
    <section class="first">
      <h2>${icon('git-pull-request')}First Brick</h2>
      <div>${firstBrick(p.first)}</div>
    </section>
    <footer>
      <div><b>Thank you for contributing to Apache Calcite!</b>
        <a href="${repo}" rel="noopener" target="_blank">${icon('github')}apache/calcite ${icon('arrow-up-right')}</a>
      </div>
      ${qr(p.login)}
    </footer>
  </div>`;
}

function render() {
  const query = new URLSearchParams(location.search).get('user')?.replace(/^@/,'');
  current = query ? lookup.get(query.toLowerCase()) : profiles[0];
  $('#copy').disabled = $('#save').disabled = !current;
  if (!current) {
    $('#report').innerHTML = `<div class="wrap missing"><h1>Contributor not found</h1>
      <p>No ${year} report for @${esc(query)}.${demo ? ' This preview uses demo data.' : ''}</p>
      <button id="choose">${icon('search')}Choose a contributor</button></div>`;
    $('#choose').onclick = openSearch;
    document.title = 'Contributor not found | Calcite Wrapped';
    return;
  }
  $('#report').innerHTML = summary(current);
  document.title = `@${current.login} | Calcite Wrapped ${year}`;
}

const input = $('#query');
const results = $('#results');
let matches = [];
let selected = 0;
function select(index) {
  if (!matches.length) return;
  selected = (index + matches.length) % matches.length;
  Array.from(results.children).forEach((el,i) => el.setAttribute('aria-selected', i===selected));
  input.setAttribute('aria-activedescendant', 'user-' + selected);
  results.children[selected].scrollIntoView({block:'nearest'});
}
function list() {
  const term = input.value.trim().replace(/^@/,'').toLowerCase();
  matches = profiles.filter(p => p.login.toLowerCase().includes(term)).sort((a,b) =>
    a.login.toLowerCase().indexOf(term) - b.login.toLowerCase().indexOf(term));
  results.innerHTML = matches.map((p,i) =>
    `<div role="option" id="user-${i}" data-index="${i}">${avatar(p,true)}<span class="handle">${esc(p.login)}</span></div>`).join('') ||
    `<p>No ${demo?'demo ':''}contributors found</p>`;
  results.hidden = false;
  $('#cancel').hidden = false;
  input.setAttribute('aria-expanded','true');
  input.removeAttribute('aria-activedescendant');
  select(0);
}
function openSearch() {
  $('#finder').classList.add('open');
  input.focus();
}
function closeSearch() {
  $('#finder').classList.remove('open');
  results.hidden = $('#cancel').hidden = true;
  input.value = '';
  input.setAttribute('aria-expanded','false');
  input.removeAttribute('aria-activedescendant');
  input.blur();
}
function choose(person) {
  if (!person) return;
  closeSearch();
  history.pushState({}, '', userURL(person.login));
  render();
  window.scrollTo(0,0);
}
input.onfocus = list;
input.oninput = list;
input.onkeydown = e => {
  if (e.key==='Escape' || e.key==='Tab') closeSearch();
  if (e.key==='Enter') choose(matches[selected]);
  if (['ArrowDown','ArrowUp'].includes(e.key)) {
    e.preventDefault();
    select(selected+(e.key==='ArrowDown'?1:-1));
  }
};
results.onclick = e => choose(matches[e.target.closest('[data-index]')?.dataset.index]);
document.addEventListener('pointerdown', e => {
  if (!results.hidden && !e.target.closest('#finder')) closeSearch();
});
window.onpopstate = () => { closeSearch(); render(); };

const dialog = $('dialog');
function show(content) {
  $('#modal-content').innerHTML = content;
  dialog.showModal();
}
$('#close').onclick = () => dialog.close();
dialog.onclick = e => { if (e.target===dialog) dialog.close(); };
$('#report').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.classList.contains('more')) {
    show(`<h2 id="modal-heading">All PR approvers</h2>
      <p>Each person counts once per merged PR for a review, merge or qualifying comment. Self-reviews and bots are excluded. Review activity uses the first qualifying event this year, in UTC.</p>
      <div class="ranks">${ranking(current.approvers)}</div>`);
  }
  if (button.dataset.award) {
    const id = button.dataset.award;
    const [label,description] = awards[id];
    const earned = current.badges.includes(id);
    show(`<div class="badge-modal"><img alt="" src="${image(id)}">
      <h2 id="modal-heading">${label}</h2><strong class="${earned?'mint':''}">${earned?'Unlocked':'Locked'}</strong>
      <p>${description}</p></div>`);
  }
  if (button.dataset.series) {
    const other = button.dataset.series==='merged'?'reviewed':'merged';
    const sibling = $('[data-series="'+other+'"]');
    const on = button.getAttribute('aria-pressed')==='true';
    button.setAttribute('aria-pressed',!on);
    sibling.setAttribute('aria-pressed','true');
    $('.chart').innerHTML = chart(current.months, on?other:'all');
  }
};

async function save() {
  const person = current;
  const frame = document.createElement('div');
  frame.className = 'export';
  frame.innerHTML = `<div class="poster">${summary(person)}</div>`;
  document.body.append(frame);
  $('#save').disabled = true;
  try {
    await document.fonts.ready;
    await Promise.all([...frame.querySelectorAll('img')].map(img => img.decode().catch(() => {img.src=image('mark');})));
    const blob = await htmlToImage.toBlob(frame.firstElementChild, {pixelRatio:2});
    if (!blob) throw new Error('Empty image');
    const link = document.createElement('a');
    link.download = `calcite-wrapped-${year}-${person.login}.png`;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
    notify('Image saved');
  } catch (error) {
    console.error(error);
    notify('Image export failed. Please try again.');
  } finally {
    frame.remove();
    $('#save').disabled = !current;
  }
}
$('#mark').src = image('mark');
$('#magnifier').innerHTML = $('#open-search').innerHTML = icon('search');
$('#cancel').innerHTML = $('#close').innerHTML = icon('x');
$('#copy').innerHTML = icon('link-2');
$('#save').innerHTML = icon('download') + '<span>Save image</span>';
$('#open-search').onclick = openSearch;
$('#cancel').onclick = closeSearch;
$('#save').onclick = save;
$('#copy').onclick = async () => {
  const url = userURL(current.login);
  try {
    await navigator.clipboard.writeText(url);
    notify(location.protocol==='file:'?'Local link copied':'Link copied');
  } catch {
    show('<h2 id="modal-heading">Copy link</h2><input readonly id="url">');
    $('#url').value = url;
    $('#url').select();
  }
};
render();
