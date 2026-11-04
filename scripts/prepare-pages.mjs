import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');

if (existsSync('CNAME')) {
  const customDomain = readFileSync('CNAME', 'utf8').trim();

  if (
    !/^(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i.test(
      customDomain,
    )
  ) {
    throw new Error('CNAME must contain a valid hostname only, without a URL path.');
  }

  writeFileSync('dist/CNAME', `${customDomain}\n`);
}
