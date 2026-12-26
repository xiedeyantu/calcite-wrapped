import test from 'node:test';
import assert from 'node:assert/strict';
import {annual,history} from '../scripts/github.mjs';

const connection = (nodes=[],endCursor=null) => ({nodes,pageInfo:{hasNextPage:!!endCursor,endCursor}});
function pr(number) {
  return {number,id:'pr'+number,commits:connection(),reviews:connection(),files:connection(),
    labels:connection(),comments:connection()};
}
test('splits over-limit searches on non-overlapping UTC dates and paginates PR connections',async () => {
  const calls = [];
  const first = pr(1);
  first.files = connection([{path:'core'}],'files');
  first.comments = connection([],'comments');
  const results = await annual(async (query,{q,after,id}) => {
    if (id) {
      assert.equal(id,'pr1');
      return {node:{[after]:connection([{path:'last'}])}};
    }
    calls.push(q);
    if (calls.length===1) return {search:{issueCount:1001}};
    if (calls.length===2) return {search:{issueCount:2,...connection([first],'next')}};
    if (after==='next') return {search:{issueCount:2,...connection([pr(2)])}};
    return {search:{issueCount:1,...connection([pr(3)])}};
  },Date.UTC(2026,0,1),Date.UTC(2026,0,3));
  assert.match(calls[1],/merged:2026-01-01\.\.2026-01-01/);
  assert.match(calls[3],/merged:2026-01-02\.\.2026-01-02/);
  assert.deepEqual(results.map(x=>x.number),[1,2,3]);
  assert.equal(results[0].files.length,2);
  assert.equal(results[0].comments.length,1);
});
test('fails on incomplete search results', async () => {
  await assert.rejects(annual(async()=>({search:{issueCount:1,...connection()}})),/changed/);
});
test('earliest merge can occur on a later page with differently cased author login', async () => {
  const since = await history(async (_, {after}) => ({repository:{pullRequests:after
    ? connection([{author:{login:'test'},mergedAt:'2017-05-12T00:00:00Z'}])
    : connection([{author:{login:'Test'},mergedAt:'2019-02-01T00:00:00Z'}],'c')}}));
  assert.equal(since.get('test'),2017);
});
