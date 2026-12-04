const API = 'https://api.github.com/graphql';

const QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }
`;

async function fetchAccount({ login, token }) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(`${login}: ${json.errors[0].message}`);
  return json.data.user.contributionsCollection;
}

function getStreaks(days) {
  let longest = 0;
  let run = 0;
  for (const { count } of days) {
    run = count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current++;
    else if (i !== days.length - 1) break;
  }

  return { current, longest };
}

async function getCombinedStats(accounts) {
  const results = await Promise.all(accounts.map(fetchAccount));

  const byDate = new Map();
  let total = 0;
  let commits = 0;
  let prs = 0;

  for (const c of results) {
    total += c.contributionCalendar.totalContributions;
    commits += c.totalCommitContributions;
    prs += c.totalPullRequestContributions;

    for (const week of c.contributionCalendar.weeks) {
      for (const { date, contributionCount } of week.contributionDays) {
        byDate.set(date, (byDate.get(date) ?? 0) + contributionCount);
      }
    }
  }

  const days = [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  return { total, commits, prs, ...getStreaks(days), days };
}

module.exports = { getCombinedStats };