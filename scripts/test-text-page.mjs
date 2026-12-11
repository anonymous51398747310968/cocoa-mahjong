// npm run text の出力をスマホ幅で操作する。外部サービスや実際のクリップボードは使わない。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { before, after, test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const html = readFileSync('.tmp/scenario-text/index.html', 'utf8');
let browser;
before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
});
after(() => browser?.close());

async function open(t) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  t.after(() => page.close());
  const url = 'http://localhost/scenario-text/';
  await page.route('**/*', route => route.request().url() === url
    ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    : route.abort());
  await page.addInitScript(() => {
    window.sent = [];
    Object.defineProperty(navigator, 'clipboard', { value: { async writeText(text) { window.copied = text; } } });
    window.claude = { use: async () => ({
      canSendToClaude: async () => 'available',
      anchorFor: async () => ({}),
      sendToClaude: async ({ text }) => {
        if (window.failSend) throw new Error('テスト用の通信失敗');
        window.sent.push(text);
      },
    }) };
  });
  await page.goto(url);
  return page;
}

test('書きかけの行でタブを押しても、入力内容と再読み込み後の下書きが残る', async t => {
  const p = await open(t);
  await p.locator('.chapter.on .msg').first().click();
  await p.fill('#edTx', '書きかけの文');
  for (const k of ['edit', 'memo']) {
    await p.click('#edK [data-k="' + k + '"]');
    assert.equal(await p.inputValue('#edTx'), '書きかけの文');
  }
  await p.reload();
  assert.equal(await p.inputValue('#edTx'), '書きかけの文');
  await p.click('#edS');
  assert.equal(await p.textContent('#reqN'), '1');
});

test('長い一覧もコピーと手動選択は全件、コメントだけを分割し送信済みの分だけ外す', async t => {
  const p = await open(t);
  const notes = ['前半', '後半'].map(s => s + 'あ'.repeat(570));
  for (const [i, text] of notes.entries()) {
    await p.locator('.chapter.on .msg').nth(i).click();
    await p.click('#edK [data-k="memo"]');
    await p.fill('#edTx', text);
    await p.click('#edS');
  }
  await p.click('#reqBtn');
  await p.click('#outC');
  const copied = await p.evaluate(() => window.copied);
  assert.equal(copied, await p.inputValue('#outTx'));
  assert.ok(copied.includes(notes[0]) && copied.includes(notes[1]), '2件を入れた一覧のコピーに欠落あり → ' + copied.split('\n')[0]);
  assert.equal(await p.textContent('#reqN'), '2');
  for (const [i, note] of notes.entries()) {
    await p.click('#outS');
    await p.waitForFunction(n => document.querySelector('#reqN').textContent === n, String(1 - i));
    const text = await p.evaluate(i => window.sent[i], i);
    assert.ok(Buffer.byteLength(text) <= 4096 && text.includes(note) && !text.includes(notes[1 - i]));
  }
});

test('コメントの到達を確認できないときは、再読み込み後も指示をコピーできる', async t => {
  const p = await open(t);
  await p.locator('.chapter.on .msg').first().click();
  await p.fill('#edTx', '送信確認ができなかった文');
  await p.click('#edS');
  await p.click('#reqBtn');
  await p.evaluate(() => { window.failSend = true; });
  await p.click('#outS');
  await p.waitForSelector('#outM.bad');
  assert.equal(await p.evaluate(() => window.sent.length), 0);
  await p.reload();
  assert.equal(await p.textContent('#reqN'), '1');
  await p.click('#reqBtn');
  await p.click('#outC');
  assert.match(await p.evaluate(() => window.copied), /送信確認ができなかった文/);
});
