import { execFileSync } from 'node:child_process'

function git(...args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8' })
}

function requiredEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing ${name}`)
  return value
}

git('add', 'packages/results/data', 'packages/docs/public/og')
if (!git('diff', '--cached', '--name-only')) {
  console.log('No changes to commit')
} else {
  const frameworks = requiredEnv('CI_FRAMEWORKS')
  const runId = requiredEnv('GITHUB_RUN_ID')
  const attempt = requiredEnv('GITHUB_RUN_ATTEMPT')
  const repository = `${requiredEnv('GITHUB_SERVER_URL')}/${requiredEnv('GITHUB_REPOSITORY')}`
  const sha = requiredEnv('GITHUB_SHA')
  const branch = `automated-stats-update-${runId}-${attempt}`
  const title = `Update benchmark results for ${frameworks}`
  const run = `${repository}/actions/runs/${runId}`

  git('config', 'user.name', 'github-actions[bot]')
  git('config', 'user.email', 'github-actions[bot]@users.noreply.github.com')
  git('switch', '-c', branch)
  git('commit', '-m', title)
  git('push', 'origin', branch)

  execFileSync(
    'gh',
    [
      'pr',
      'create',
      '--title',
      title,
      '--body',
      `Benchmark results for ${frameworks} from [run ${runId}](${run}) at ${sha}.`,
      '--base',
      'main',
      '--head',
      branch,
    ],
    { stdio: 'inherit' },
  )
}
