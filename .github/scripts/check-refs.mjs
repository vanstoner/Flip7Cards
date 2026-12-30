// Every commit names its story: `Refs: #4` (or `Refs: #4, #9`) on its own line.
// node check-refs.mjs --self-test | node check-refs.mjs <base> <head>
import { execFileSync } from 'node:child_process';

const ok = (message) => /^Refs:[ \t]*#[1-9]\d*([ \t]*,?[ \t]*#[1-9]\d*)*[ \t]*$/m.test(message);

if (process.argv[2] === '--self-test') {
  const cases = [
    ['Add x\n\nRefs: #1', true],
    ['Add x\n\nRefs: #1, #22\nCo-Authored-By: A <a@b>', true],
    ['Add x\r\n\r\nRefs: #3\r\n'.replace(/\r/g, ''), true],
    ['Add x (#1)', false],
    ['Add x\n\nRefs: none', false],
    ['Refs: #0', false],
  ];
  const bad = cases.filter(([m, want]) => ok(m) !== want);
  if (bad.length) {
    console.error('WHY THIS JOB FAILED: self-test failed on', JSON.stringify(bad));
    process.exit(1);
  }
  console.log(`self-test: ${cases.length} cases pass`);
} else {
  const [base, head] = process.argv.slice(2);
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });
  const shas = git('rev-list', '--no-merges', `${base}..${head}`).split('\n').filter(Boolean);
  const bad = shas.filter((s) => !ok(git('log', '-1', '--format=%B', s)));
  if (bad.length) {
    console.error('WHY THIS JOB FAILED: these commits have no "Refs: #n" line:');
    bad.forEach((s) => console.error('  ' + git('log', '-1', '--format=%h %s', s).trim()));
    process.exit(1);
  }
  console.log(`${shas.length} commit(s) name their story`);
}
