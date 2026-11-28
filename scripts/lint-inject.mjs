// Fails when a constructor parameter has no decorator (`@Inject(...)`, `@InjectDrizzle()`...).
// Vercel compiles `src/main.ts` with esbuild, which emits no decorator metadata: Nest can
// only inject what is named explicitly, anything else would silently be `undefined`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? entry.name === '__tests__'
        ? []
        : files(join(dir, entry.name))
      : entry.name.endsWith('.ts')
        ? [join(dir, entry.name)]
        : [],
  );

const problems = [];
for (const file of files('src')) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(/constructor\(([\s\S]*?)\)\s*\{/g)) {
    for (const param of match[1].split(/,(?![^<]*>)/)) {
      if (
        /\b(private|protected|public) readonly\b/.test(param) &&
        !param.includes('@')
      ) {
        problems.push(`${file}: ${param.trim()}`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error(
    'Constructor parameters without @Inject():\n' + problems.join('\n'),
  );
  process.exit(1);
}
console.log('explicit injection: OK');
