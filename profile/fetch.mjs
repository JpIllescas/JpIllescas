// Reads public GitHub data for the user in config.json and saves it to
// profile/data/github.json. Needs GITHUB_TOKEN. Without it, it exits quietly
// and render.mjs falls back to sample data.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN set: skipping fetch. The cards will use sample data.');
  process.exit(0);
}

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(body.errors ?? body)}`);
  }
  return body.data;
}

// The contribution calendar covers the last year.
const userQuery = `
query ($login: String!) {
  user(login: $login) {
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

// Owned, non-fork repos: stars and language sizes (paged).
const repoQuery = `
query ($login: String!, $after: String) {
  user(login: $login) {
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

const login = config.username;
const { user } = await graphql(userQuery, { login });

let after = null;
let repoCount = 0;
let stars = 0;
const languages = new Map();
do {
  const data = await graphql(repoQuery, { login, after });
  const repos = data.user.repositories;
  repoCount = repos.totalCount;
  for (const repo of repos.nodes) {
    stars += repo.stargazerCount;
    for (const edge of repo.languages.edges) {
      const prev = languages.get(edge.node.name) ?? { size: 0, color: edge.node.color };
      prev.size += edge.size;
      languages.set(edge.node.name, prev);
    }
  }
  after = repos.pageInfo.hasNextPage ? repos.pageInfo.endCursor : null;
} while (after);

const cc = user.contributionsCollection;
const days = cc.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .map((d) => ({ date: d.date, count: d.contributionCount }));

const out = {
  username: login,
  stats: {
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: repoCount,
    followers: user.followers.totalCount,
  },
  totalContributions: cc.contributionCalendar.totalContributions,
  calendar: days,
  languages: [...languages.entries()]
    .map(([name, v]) => ({ name, size: v.size, color: v.color }))
    .sort((a, b) => b.size - a.size),
};

await mkdir(path.join(here, 'data'), { recursive: true });
await writeFile(path.join(here, 'data', 'github.json'), JSON.stringify(out, null, 2) + '\n');
console.log(
  `Saved data for ${login}: ${out.totalContributions} contributions, ${repoCount} repos, ${out.languages.length} languages.`,
);
