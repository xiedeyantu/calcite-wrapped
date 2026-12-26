// Fictional examples exercise all contributor states, including review-only.
const contributors = ['alexchen','sarahkim','mira-dev','rileyj','devonlee','kaiwan'];
const monthly = [
  [[3,5,4,7,5,8,6,9,5,7,4,3], [2,3,6,4,3,6,4,7,3,5,6,2]],
  [[1,0,1,1,1,0,2,0,0,2,4,0], [3,0,1,3,1,0,1,4,0,2,3,2]],
  [[1,1,3,3,2,2,4,2,3,2,1,0], [1,3,0,4,3,2,4,1,1,0,2,0]],
  [[0,0,0,1,1,1,4,2,1,2,0,1], [1,1,2,1,0,3,2,2,0,0,1,0]],
  [[0,1,1,1,0,1,1,1,1,0,1,1], [1,1,1,1,0,1,1,2,0,1,0,0]],
  [Array(12).fill(0), [2,0,0,0,1,0,0,1,1,0,2,0]]
];

export function example() {
  const people = {};
  const stats = [[12846,3219],[2480,603],[4225,1058],[5193,374],[615,289],[0,0]];
  const titles = [
    '[CALCITE-7318] Improve filter pushdown for nested joins',
    '[CALCITE-7432] Add tests for window functions',
    '[CALCITE-7301] Handle nulls in the SQL parser',
    '[CALCITE-7489] Simplify redundant projections',
    'Improve the adapter documentation'
  ];
  const avatar = index => `art/user${index}.png`;
  contributors.forEach((login, i) => {
    const [a,b] = monthly[i];
    const total = arr => arr.reduce((x,y) => x+y);
    const months = a.map((n,j) => [n,b[j]]);
    people[login] = {
      login, avatar:avatar(i), since:[2022,2024,2021,2025,2026,null][i],
      merged:total(a), reviewed:total(b), months, activeMonths:months.filter(([x,y])=>x+y).length,
      additions:stats[i][0], deletions:stats[i][1],
      badges:[
        ['first','jira','optimizer','parser','bug','reviewer'],
        ['first','jira','night','reviewer'],['first','jira','parser','night','reviewer'],
        ['first','jira','optimizer','reviewer'],['first'],[]
      ][i],
      approvers: i===5 ? [] : contributors.filter(n => n!==login).map((name,k) => ({
        login:name, avatar:avatar(contributors.indexOf(name)), count:Math.ceil([.48,.33,.23,.14,.08][k]*total(a))
      })),
      first: i===5 ? null : {number: 4807+i*19, title:titles[i], mergedAt:new Date(Date.UTC(2026,a.findIndex(n=>n>0),6+i)).toISOString()}
    };
  });
  return people;
}
