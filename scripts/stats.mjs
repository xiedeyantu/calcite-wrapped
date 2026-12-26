export const year = 2026;
const loginOf = actor => actor?.__typename === 'User' ? actor.login : null;
const keyOf = actor => loginOf(actor)?.toLowerCase();
const inYear = time => time && new Date(time).getUTCFullYear() === year;
export const tickets = title => title.match(/(?<=\[)CALCITE-\d+(?=\])/g) || [];

function addBadges(badges, pr, bugs) {
  badges.add('first');
  const keys = tickets(pr.title);
  if (keys.length) badges.add('jira');
  if (keys.some(key => bugs.has(key)) || pr.labels.some(l => /\bbug(s|fix)?\b/i.test(l.name))) {
    badges.add('bug');
  }
  for (const {path} of pr.files) {
    if (path.startsWith('core/src/main/java/org/apache/calcite/rel/rules/')) badges.add('optimizer');
    if (/^(core\/src\/main\/codegen|babel)\//.test(path)) badges.add('parser');
  }
  if (pr.commits.some(({commit: c}) => keyOf(c.author?.user) === keyOf(pr.author) &&
      inYear(c.authoredDate) && new Date(c.authoredDate).getUTCHours() < 5)) badges.add('night');
}

// Comments are evidence of review only if they approve or contain actionable feedback.
export function isFeedback(body) {
  const text = body.replace(/^>.*$/gm, '').replace(/\x60{3}[\s\S]*?\x60{3}/g, '').trim();
  return /(?:^|\s)\+1\b|\b(lgtm|approved?|looks good|ship it|nit|suggestion|please (?:add|change|update|remove|fix|use|check))\b/i.test(text)
    || (text.length >= 24 && /\b(should|could|would|consider|reviewed|instead|tests?|fails?|regression|rename|simplify)\b/i.test(text));
}

export function aggregate(pulls, since = new Map(), bugs = new Set()) {
  const people = new Map();
  function profile(actor) {
    const key = keyOf(actor);
    if (!people.has(key)) people.set(key, {
      login: actor.login, since: since.get(key) ?? null, avatar: actor.avatarUrl,
      merged: 0, reviewed: 0, additions: 0, deletions: 0,
      months: Array.from({length: 12}, () => [0, 0]),
      approvers: new Map(), badges: new Set(), first: null
    });
    return people.get(key);
  }

  const seen = new Set();
  for (const pr of pulls) {
    if (!inYear(pr.mergedAt) || seen.has(pr.number)) continue;
    seen.add(pr.number);
    const author = keyOf(pr.author) ? profile(pr.author) : null;
    if (author) {
      author.since ??= year;
      author.merged++;
      author.months[new Date(pr.mergedAt).getUTCMonth()][0]++;
      author.additions += pr.additions;
      author.deletions += pr.deletions;
      if (!author.first || pr.mergedAt < author.first.mergedAt) {
        const {number, title, mergedAt} = pr;
        author.first = {number, title, mergedAt};
      }
      addBadges(author.badges, pr, bugs);
    }

    const participants = new Map();
    const reviewed = new Set();
    function record(actor, time) {
      const key = keyOf(actor);
      if (!key || key === keyOf(pr.author) || !time || time > pr.mergedAt) return;
      participants.set(key, actor);
      // The first qualifying event this year determines the review month.
      if (inYear(time) && !reviewed.has(key)) {
        const reviewer = profile(actor);
        reviewer.reviewed++;
        reviewer.months[new Date(time).getUTCMonth()][1]++;
        reviewed.add(key);
      }
    }
    const events = pr.reviews.filter(r => r.submittedAt && r.state !== 'PENDING')
      .map(r => [r.author, r.submittedAt]);
    for (const comment of pr.comments) {
      if (isFeedback(comment.body)) events.push([comment.author, comment.createdAt]);
    }
    events.sort((a,b) => a[1].localeCompare(b[1]));
    for (const event of events) record(...event);
    record(pr.mergedBy, pr.mergedAt);
    if (author) for (const [key, actor] of participants) {
      const rank = author.approvers.get(key) || {login: actor.login, avatar: actor.avatarUrl, count: 0};
      rank.count++;
      author.approvers.set(key, rank);
    }
  }

  const data = Object.create(null);
  for (const person of people.values()) {
    person.activeMonths = person.months.filter(([a,b]) => a || b).length;
    if (person.reviewed >= 10) person.badges.add('reviewer');
    person.badges = [...person.badges];
    person.approvers = [...person.approvers.values()].sort((a,b) => b.count - a.count || a.login.localeCompare(b.login));
    data[person.login] = person;
  }
  return data;
}
