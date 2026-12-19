import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const portfolioPath = 'src/data/portfolio.json';
const commitMessage = 'Update portfolio content from editor';

export async function publishPortfolio(workspace, data) {
  const git = async (...args) => {
    const { stdout } = await run('git', args, {
      cwd: workspace,
      windowsHide: true,
      timeout: 30_000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
    });
    return stdout.trim();
  };

  if (await git('branch', '--show-current') !== 'main' ||
      await git('rev-parse', '--symbolic-full-name', '@{upstream}') !== 'refs/remotes/origin/main') {
    throw new Error('Switch to main tracking origin/main before publishing.');
  }

  await git('fetch', '--no-tags', 'origin', 'refs/heads/main:refs/remotes/origin/main');
  const upstream = await git('rev-parse', 'origin/main');
  if (await git('merge-base', upstream, 'HEAD') !== upstream) {
    throw new Error('GitHub has newer changes. Sync main before publishing again.');
  }

  const pending = `${upstream}..HEAD`;
  const subjects = await git('log', '--format=%s', pending);
  const paths = await git('log', '-m', '--format=', '--name-only', pending);
  if (subjects && (subjects.split(/\r?\n/).some(subject => subject !== commitMessage) ||
      paths.split(/\r?\n/).some(path => path.trim() && path !== portfolioPath))) {
    throw new Error('Local main has commits outside the editor. Push or sync those separately before retrying.');
  }

  if (await git('diff', '--name-only', 'HEAD', '--', portfolioPath)) {
    await git('commit', '--only', '-m', commitMessage, '--', portfolioPath);
  }
  const head = await git('rev-parse', 'HEAD');
  const committedData = await git('show', `${head}:${portfolioPath}`);
  if (JSON.stringify(JSON.parse(committedData)) !== JSON.stringify(data)) {
    throw new Error('The portfolio changed during the build. Retry to publish the current content.');
  }
  if (head !== upstream) await git('push', 'origin', `${head}:refs/heads/main`);
}
