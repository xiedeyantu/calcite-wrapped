import {setTimeout as delay} from 'node:timers/promises';
import {year} from './stats.mjs';

export async function graphql(query, variables) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Set GH_TOKEN or GITHUB_TOKEN to collect public GitHub data.');
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch('https://api.github.com/graphql', {
        method: 'POST', signal: AbortSignal.timeout(60000),
        headers: {authorization: `Bearer ${token}`, 'content-type': 'application/json'},
        body: JSON.stringify({query, variables})
      });
      if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
      const {data, errors} = await response.json();
      if (errors?.length) throw new Error(errors.map(e => e.message).join('\n'));
      return data;
    } catch (error) {
      if (attempt === 3 || response?.status === 401) throw error;
      const retry = Number(response?.headers.get('retry-after')) || 2 ** (attempt + 1);
      console.warn('Retrying GitHub request', error.message);
      await delay(retry * 1000);
    }
  }
}

const page = 'pageInfo { endCursor hasNextPage }';
const actor = '{ __typename login avatarUrl(size:160) }';
const fields = {
  files: 'path',
  labels: 'name',
  commits: 'commit { authoredDate author { user { __typename login } } }',
  reviews: `author ${actor} state submittedAt`,
  comments: `author ${actor} body createdAt`
};
const connections = Object.entries(fields).map(([key, value]) =>
  `${key}(first: 30) { ${page} nodes { ${value} } }`).join('\n');
const searchQuery = `query Annual($q: String!, $after: String) {
  search(query:$q, type:ISSUE, first:25, after:$after) {
    issueCount ${page}
    nodes { ... on PullRequest {
      id number title mergedAt additions deletions
      author ${actor} mergedBy ${actor}
      ${connections}
    } }
  }
}`;

function next(connection) {
  if (!connection.pageInfo.hasNextPage) return null;
  if (!connection.pageInfo.endCursor) throw new Error('Missing GitHub pagination cursor');
  return connection.pageInfo.endCursor;
}

async function expand(pr, request) {
  for (const [key, value] of Object.entries(fields)) {
    const nodes = pr[key].nodes.slice();
    let after = next(pr[key]);
    while (after) {
      const query = `query More($id:ID!, $after:String!) {
        node(id:$id) { ... on PullRequest {
          ${key}(first:100, after:$after) { ${page} nodes { ${value} } }
        } }
      }`;
      const result = (await request(query, {id: pr.id, after})).node[key];
      nodes.push(...result.nodes);
      after = next(result);
    }
    pr[key] = nodes.filter(Boolean);
  }
  return pr;
}

const day = 86400000;
const date = ms => new Date(ms).toISOString().slice(0, 10);
export async function annual(request = graphql, start = Date.UTC(year, 0), end = Date.UTC(year+1, 0)) {
  const q = `repo:apache/calcite is:pr is:merged merged:${date(start)}..${date(end-day)} sort:created-asc`;
  const pulls = new Map();
  let after = null;
  let count;
  do {
    const {search} = await request(searchQuery, {q, after});
    count = search.issueCount;
    if (count > 1000) {
      const mid = start + Math.floor((end-start)/day/2)*day;
      if (mid === start) throw new Error(`More than 1000 merges on ${date(start)}`);
      return [...await annual(request, start, mid), ...await annual(request, mid, end)];
    }
    for (const pr of search.nodes) pulls.set(pr.number, await expand(pr, request));
    after = next(search);
  } while (after);
  if (count !== pulls.size) throw new Error('GitHub search result changed during pagination. Run again.');
  return [...pulls.values()];
}

// Search order is not merge order. Scan the historical merge timestamps once for all logins.
export async function history(request = graphql) {
  const query = `query History($after:String) {
    repository(owner:"apache",name:"calcite") {
      pullRequests(first:100, states:[MERGED], after:$after, orderBy:{field:CREATED_AT,direction:ASC}) {
        ${page} nodes { mergedAt author { login } }
      }
    }
  }`;
  const since = new Map();
  let after = null;
  do {
    const batch = (await request(query, {after})).repository.pullRequests;
    for (const {author, mergedAt} of batch.nodes) {
      if (!author || !mergedAt) continue;
      const key = author.login.toLowerCase();
      const y = new Date(mergedAt).getUTCFullYear();
      if (y <= year) since.set(key, Math.min(since.get(key) || year, y));
    }
    after = next(batch);
  } while (after);
  return since;
}
