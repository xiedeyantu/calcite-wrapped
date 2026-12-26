import {mkdir, rename, writeFile} from 'node:fs/promises';
import {aggregate, tickets, year} from './stats.mjs';
import {annual, history} from './github.mjs';

async function bugKeys(pulls) {
  const keys = [...new Set(pulls.flatMap(pr => tickets(pr.title)))];
  const bugs = new Set();
  for (let i=0; i<keys.length; i+=40) {
    const url = new URL('https://issues.apache.org/jira/rest/api/2/search');
    url.searchParams.set('jql', `key in (${keys.slice(i,i+40).join(',')}) AND issuetype = Bug`);
    url.searchParams.set('fields', 'key');
    url.searchParams.set('maxResults', '40');
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      for (const issue of (await response.json()).issues) bugs.add(issue.key);
    } catch (error) {
      console.warn('JIRA unavailable, using GitHub labels for remaining bug checks.', error.message);
      break;
    }
  }
  return bugs;
}

const pulls = await annual();
if (!pulls.length) throw new Error('No merged PRs returned, refusing to publish an empty report.');
const since = await history();
const people = aggregate(pulls, since, await bugKeys(pulls));
if (!Object.keys(people).length) throw new Error('No human contributors returned.');
const file = `public/data/${year}.json`;
await mkdir('public/data', {recursive:true});
await writeFile(file + '.tmp', JSON.stringify(people));
await rename(file + '.tmp', file);
console.log(`Wrote ${pulls.length} PRs and ${Object.keys(people).length} contributors to ${file}`);
