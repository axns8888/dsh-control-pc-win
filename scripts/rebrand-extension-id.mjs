#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
const NEW_ID = 'lmggmipojkcogaflkojmpciaacecdkfh';
const OLD_PUBLIC_KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAverdY9VvWBZT3unIqI8M6K+JX0kgK4VKM1ML3Gq40LYgdy/Y/MaMODvfPKy1Yp3V9ddKJFo4BUIVh80s5fi1Q6x5pGiiuSpAX47AgAbqBHiU8NNtWqC0S5GhSMstSrc3P9Msl6FQkpFTRs5eeIagCy/GhAirrDchw5IoOKewxEEiUTGePIjOz9ugk2QM0ZSV7SiUVVKNIIgsj350zrE6JOK+JxiNSKATYFQiKtdY4fCuuv2zmPoABoUlfd4Vs4SMDQckWaynnSUvIyuERAgNFWvBp5oq5ghY9FnlM1+x/qJxry4GOlDP2/ClPtPdXxaVa6FYOFE2+sqhlcDVUkE7hwIDAQAB';
const NEW_PUBLIC_KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAnIr85hGQso/e9uOZ5Y+s8IUuZ/DyEm0tQRCLuSglJbgDH5Y1efXawho9Td2q2pEybcGAfeVeJd76dRnMTmPHhfxpeQ377W0pC9QIhRfkCp6xlQXf0iE03ZNbzuFXubT7GsmrxaJcHCXxCibsFcXlN/ePHCbaUkOPirJvA+3AL6LgmaZxCC73FcysI6Mbto3N4Y+YPBmHIzpHQyi7NhrFc8k9pKv23oZmsVdCJ37Ad0Kzhqy31uR/SJtpiEOaGI2wSkFs+Ot+q8CMKLdf6qvXNfuuCfftwVTU0KggvAWvu4I9nnAhs3azG5L+uUqwtq5QY98UJYETzZg3T/JhaNjNbQIDAQAB';
const OLD_GECKO = 'computer-use-win@computeruse.win';
const NEW_GECKO = 'dsh-control-windows@local';
const OLD_IDS = ['pjibdllmlcihclpkkdagglpoghdnhdoi', 'gkkafiaamdmjfffnegnineckhabkbmgp', 'jjoeekfcdjepbhjbkfaepdjoaihdnkga'];

const files = [
  'extension/manifest.json', 'extension-firefox/manifest.json', 'extension-firefox/popup.js',
  'mcp/dsh-plugin.mjs', 'mcp/browser-extension-install.mjs',
  'test/browser-firefox-extension.mjs', 'README.md', 'README.en.md',
  'CONTRIBUTING.md', 'docs/computer-use-settings.md', 'docs/wiki/architecture.md',
  'docs/wiki/mcp-tools.md', 'docs/wiki/safety.md',
];
for (const f of files) {
  let s = readFileSync(f, 'utf8');
  const before = s;
  s = s.split(OLD_PUBLIC_KEY).join(NEW_PUBLIC_KEY);
  s = s.split(OLD_GECKO).join(NEW_GECKO);
  if (f === 'mcp/dsh-plugin.mjs') {
    s = s.replace(/const DEFAULT_EXTENSION_IDS = Object\.freeze\(\[[\s\S]*?\]\);/, 'const DEFAULT_EXTENSION_IDS = Object.freeze([' + "'" + NEW_ID + "'" + ']);');
  }
  if (f === 'mcp/browser-extension-install.mjs') {
    s = s.replace(/export const EXTENSION_IDS = \[[^\]]*\];/, "export const EXTENSION_IDS = ['" + NEW_ID + "'];");
    s = s.replace(/chrome: \{ id: '[^']+', listed: true \}/, "chrome: { id: '" + NEW_ID + "', listed: false }");
    s = s.replace(/edge: \{ id: '[^']+', listed: true \}/, "edge: { id: '" + NEW_ID + "', listed: false }");
    s = s.replace(/firefox: \{ id: FIREFOX_EXTENSION_ID, listed: true/, 'firefox: { id: FIREFOX_EXTENSION_ID, listed: false');
  }
  // Replace any remaining old ids outside CHANGELOG (historical links stay)
  for (const old of OLD_IDS) {
    if (f.startsWith('README') && s.includes('chromewebstore.google.com/detail/' + old)) continue;
    if (f.startsWith('README') && s.includes('microsoftedge.microsoft.com/addons/detail/' + old)) continue;
    s = s.split(old).join(NEW_ID);
  }
  if (s !== before) { writeFileSync(f, s, 'utf8'); console.log('updated', f); }
}
