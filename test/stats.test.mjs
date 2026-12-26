import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregate, isFeedback} from '../scripts/stats.mjs';

const user = login => ({__typename:'User', login, avatarUrl:'https://avatars.githubusercontent.com/' + login});
const time = '2026-03-04T00:00:00Z';
const primary = user('Author');
const peer = user('Peer');
const pull = (overrides = {}) => ({
  number:10, mergedAt:time, author:primary, mergedBy:peer,
  additions:35, deletions:4, title:'[CALCITE-1234] Add rule',
  reviews:[], labels:[], comments:[], files:[], commits:[], ...overrides
});
const review = (author, submittedAt=time) => ({author, state:'COMMENTED', submittedAt});
const comment = (author,body,createdAt=time) => ({author,body,createdAt});

test('counts distinct PRs, qualifying feedback, merges and reviews once across months', () => {
  const pr = pull({
    reviews:[review(user('PEER')),review(peer,'2026-02-01T00:00:00Z'), review(primary), review(null),
      review({__typename:'Bot',login:'bot'}), review(user('Late'),'2026-05-01T00:00:00Z')],
    comments:[comment(peer,'LGTM','2026-01-31T23:59:59Z'),comment(user('Noise'),'Thanks!'),
      comment(user('Critic'),'Could you add a regression test?'),comment(primary,'LGTM')]
  });
  const result = aggregate([pr,pr],new Map([['author',2019]]));
  assert.deepEqual(Object.keys(result).sort(), ['Author','Critic','Peer']);
  assert.equal(result.Author.merged,1);
  assert.equal(result.Author.since,2019);
  assert.equal(result.Author.reviewed,0);
  assert.equal(result.Author.approvers.length,2);
  assert.equal(result.Peer.reviewed,1);
  assert.equal(result.Peer.activeMonths,1);
  assert.deepEqual(result.Peer.months[0],[0,1]);
  assert.equal(result.Peer.first,null);
  assert.equal(result.Peer.since,null);
  assert.deepEqual(result.Critic.months[2],[0,1]);
});
test('orders first merge by mergedAt, preserves review-only users and limits data to the annual cohort', () => {
  const records = aggregate([
    pull({number:11, mergedAt:'2026-12-31T23:59:59Z', reviews:[review(user('Old'),'2025-12-01T11:00:00Z')]}),
    pull({number:12, mergedAt:'2027-01-01T00:00:00Z'}),
    pull({number:13, mergedAt:'2025-12-31T23:59:59Z'}),
    pull({number:14, author:null}),
    pull({number:15, mergedAt:'2026-01-01T00:00:00Z'})
  ]);
  assert.equal(records.Author.first.number,15);
  assert.equal(records.Author.additions,70);
  assert.equal(records.Author.deletions,8);
  assert.equal(records.Author.activeMonths,2);
  assert.equal(records.Author.approvers[0].count,2);
  assert.equal(records.Author.approvers[1].login,'Old');
  assert.equal(records.Old,undefined);
  assert.equal(records.Peer.reviewed,3);
});
test('unlocks all seven Calcite awards and enforces the UTC night window and author identity', () => {
  const commit = (user,authoredDate) => ({commit:{author:{user},authoredDate}});
  const commits = [commit(peer,time),commit(primary,'2026-01-01T05:00:00Z')];
  const pr = pull({files:[{path:'babel/foo'},{path:'core/src/main/java/org/apache/calcite/rel/rules/Rule.java'}],commits});
  assert.equal(aggregate([pr]).Author.badges.includes('night'), false);
  commits.push(commit(primary,'2026-01-31T04:59:59Z'));
  const other = Array.from({length:10}, (_,i) => pull({author:peer,mergedBy:primary,number:i}));
  assert.deepEqual(aggregate([pr,...other],new Map(),new Set(['CALCITE-1234'])).Author.badges.sort(),
    ['bug','first','jira','night','optimizer','parser','reviewer']);
  const {Author} = aggregate([pull({title:'CALCITE-1 missing brackets', labels:[{name:'bug'}],files:[{path:'core/src/main/codegen/X'}]})]);
  assert.deepEqual(Author.badges.sort(), ['bug','first','parser']);
});
test('does not count quoted approvals or casual thanks', () => {
  assert.equal(isFeedback('> LGTM\nThanks!'),false);
  assert.ok(isFeedback('+1'));
  assert.ok(isFeedback('Please change the name.'));
});
