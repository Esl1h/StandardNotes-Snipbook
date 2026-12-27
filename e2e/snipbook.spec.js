import { expect, test } from '@playwright/test';
import { hostLogs, openHost } from './snHost.js';

const NOTE = '# %% Login\nssh {{user=root}}@{{host}}\n';

// The sandboxed host has origin "null", which Chromium keeps from localhost; in
// the app the plugin comes from a public host.
test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks'] } });

test('opening a note saves nothing, and editing saves plain text', async ({ page }) => {
  const frame = await openHost(page, { text: NOTE });
  await expect(frame.getByRole('textbox', { name: 'Code' })).toContainText('ssh');
  expect(await hostLogs(page, 'save-items')).toHaveLength(0);
  await frame.getByRole('textbox', { name: 'Code' }).press('Control+End');
  await page.keyboard.type('ls');
  await expect
    .poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text)
    .toBe(`${NOTE}ls`);
});

test('works in the sandboxed origin: grammar loads, block copies filled', async ({ page }) => {
  const errors = [];
  // The sandbox refuses the async clipboard and Chromium logs it; the copy
  // then goes through the selection, which is what gets checked below.
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Clipboard API has been blocked')) {
      errors.push(message.text());
    }
  });
  await page.addInitScript(() => {
    document.addEventListener('copy', () => {
      window.copied = document.activeElement.value;
    });
  });
  const frame = await openHost(page, { text: NOTE, opaqueOrigin: true });
  await expect(frame.getByLabel('Language')).toContainText('Auto (Shell)');
  // Highlighting spans appear only once the lazy grammar chunk has run.
  await expect(frame.locator('.cm-line span').first()).toBeVisible();
  await frame.getByLabel('host').fill('box');
  await frame.getByRole('button', { name: 'Copy Login' }).click();
  await expect(frame.getByRole('status')).toHaveText('Login copied');
  expect(await frame.locator('body').evaluate(() => window.copied)).toBe('ssh root@box');
  expect(await hostLogs(page, 'save-items')).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('the phone key bar types into the note', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  const frame = await openHost(page, { text: 'a', platform: 'android', environment: 'mobile' });
  await frame.getByRole('textbox', { name: 'Code' }).press('Control+End');
  await frame.getByRole('button', { name: '|', exact: true }).click();
  await expect.poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text).toBe('a|');
});

test('marks broken JSON and formats it once fixed, in the sandboxed origin', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const frame = await openHost(page, { text: '{"a":1,}', opaqueOrigin: true });
  await expect(frame.locator('.problem')).toContainText('JSON');
  const code = frame.getByRole('textbox', { name: 'Code' });
  await code.press('Control+End');
  await code.press('ArrowLeft');
  await code.press('Backspace');
  await expect(frame.locator('.problem')).toHaveCount(0);
  await frame.getByRole('button', { name: 'Format' }).click();
  await expect
    .poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text)
    .toBe('{ "a": 1 }\n');
  expect(errors).toEqual([]);
});

test('the command palette transforms the note', async ({ page }) => {
  const frame = await openHost(page, { text: 'b\na' });
  await frame.getByRole('textbox', { name: 'Code' }).press('Control+Shift+P');
  await frame.getByRole('combobox', { name: 'Search commands' }).fill('sort');
  await frame.getByRole('combobox', { name: 'Search commands' }).press('Enter');
  await expect.poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text).toBe('a\nb');
});

test('a picked theme colors the editor and is remembered', async ({ page }) => {
  const frame = await openHost(page, { text: '{"a": [1]}' });
  await frame.getByLabel('Theme').selectOption('dracula');
  // The bar follows the palette, not only the code.
  await expect(frame.locator('.workspace')).toHaveCSS('background-color', 'rgb(40, 42, 54)');
  await expect(frame.locator('.cm-editor')).toHaveCSS('background-color', 'rgb(40, 42, 54)');
  await expect(frame.locator('.bracket-1').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.componentData.theme)).toBe('dracula');
  expect(await hostLogs(page, 'save-items')).toHaveLength(0);
});

test('the bar folds away and stays folded', async ({ page }) => {
  const frame = await openHost(page, { text: 'x' });
  await frame.getByRole('button', { name: 'Hide the bar' }).click();
  await expect(frame.locator('.top-bar')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.componentData.bar)).toBe('false');
  await frame.getByRole('button', { name: 'Show the bar' }).click();
  await expect(frame.locator('.top-bar')).toBeVisible();
});

test('marks a broken INI section', async ({ page }) => {
  const frame = await openHost(page, { text: '[a]\nk=1\n[b\n' });
  await expect(frame.getByLabel('Language')).toContainText('Auto (Properties files)');
  await expect(frame.locator('.problem')).toContainText('Line 3');
});

test('Vim mode edits the note and can be turned off', async ({ page }) => {
  const frame = await openHost(page, { text: 'one\ntwo', opaqueOrigin: true });
  await frame.getByRole('button', { name: 'Commands' }).click();
  await frame.getByRole('option', { name: 'Toggle Vim mode' }).click();
  await expect(frame.locator('.cm-vim-panel')).toContainText('NORMAL');
  await frame.getByRole('textbox', { name: 'Code' }).click();
  await page.keyboard.type('ggdd');
  await expect.poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text).toBe('two');
  await page.keyboard.press('Control+Shift+P');
  await expect(frame.getByRole('dialog', { name: 'Commands' })).toBeVisible();
  await page.keyboard.press('Escape');
  await frame.getByRole('button', { name: 'Commands' }).click();
  await frame.getByRole('option', { name: 'Toggle Vim mode' }).click();
  await expect(frame.locator('.cm-vim-panel')).toHaveCount(0);
});

test('a locked note stays untouched under Vim', async ({ page }) => {
  const frame = await openHost(page, { text: 'one', locked: true, componentData: { keys: 'vim' } });
  await expect(frame.getByText('This note is locked')).toBeVisible();
  await expect(frame.locator('.cm-vim-panel')).toHaveCount(0);
});

test('downloads a block filled, named after it', async ({ page }) => {
  const frame = await openHost(page, { text: '#!/bin/sh\n# %% Login\nssh {{env=dev|prod}}\n' });
  await frame.getByLabel('env').selectOption('prod');
  const download = page.waitForEvent('download');
  await frame.getByRole('button', { name: 'Download Login' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Login.sh');
  const chunks = await (await file.createReadStream()).toArray();
  expect(chunks.join('')).toBe('ssh prod');
});

test('a tool shows its result without touching the note', async ({ page }) => {
  const frame = await openHost(page, { text: 'abc', opaqueOrigin: true });
  await frame.getByRole('button', { name: 'Commands' }).click();
  await frame.getByRole('option', { name: 'SHA-256' }).click();
  await expect(frame.getByRole('dialog', { name: 'SHA-256' })).toContainText('ba7816bf');
  expect(await hostLogs(page, 'save-items')).toHaveLength(0);
});

test('compares the note with a pasted text without changing it', async ({ page }) => {
  const frame = await openHost(page, { text: 'same\nnew', opaqueOrigin: true });
  await frame.getByRole('button', { name: 'Commands' }).click();
  await frame.getByRole('option', { name: 'Compare with pasted text' }).click();
  await frame.getByLabel('Text to compare with').fill('same\nold');
  await frame.getByRole('button', { name: 'Compare', exact: true }).click();
  const diff = frame.locator('.diff');
  await expect(diff.locator('.cm-deletedChunk')).toContainText('old');
  await expect(diff.locator('.cm-changedLine')).toContainText('new');
  expect(await hostLogs(page, 'save-items')).toHaveLength(0);
});

test('follows the spell check switch and opens new notes in the default language', async ({
  page,
}) => {
  const frame = await openHost(page, { text: 'x', componentData: { language: 'Python' } });
  await expect(frame.getByLabel('Language')).toHaveValue('Python');
  const code = frame.getByRole('textbox', { name: 'Code' });
  await expect(code).toHaveAttribute('spellcheck', 'false');
  await page.evaluate(() => window.sendNote('n1', 'x', { spellcheck: true }));
  await expect(code).toHaveAttribute('spellcheck', 'true');
  await frame.getByLabel('Language').selectOption('Go');
  await frame.getByRole('button', { name: 'Commands' }).click();
  await frame.getByRole('option', { name: 'Set current language as default' }).click();
  await expect.poll(() => page.evaluate(() => window.componentData.language)).toBe('Go');
});

test('line numbers stay beside their lines when the bar folds', async ({ page }) => {
  const frame = await openHost(page, { text: 'a\nb\nc' });
  const misalignment = async () => {
    const line = await frame.locator('.cm-line').first().boundingBox();
    const number = await frame
      .locator('.cm-lineNumbers .cm-gutterElement')
      .filter({ hasText: /^1$/ })
      .boundingBox();
    return Math.round(Math.abs(line.y - number.y));
  };
  await expect.poll(misalignment).toBe(0);
  await frame.getByRole('button', { name: 'Hide the bar' }).click();
  await expect.poll(misalignment).toBe(0);
  await frame.getByRole('button', { name: 'Show the bar' }).click();
  await expect.poll(misalignment).toBe(0);
});

test('a ThemeMirror theme colors the code and the chrome', async ({ page }) => {
  const frame = await openHost(page, { text: 'x', componentData: { theme: 'cobalt' } });
  await expect(frame.locator('.cm-editor')).toHaveCSS('background-color', 'rgb(0, 37, 75)');
  await expect(frame.locator('.workspace')).toHaveCSS('background-color', 'rgb(0, 37, 75)');
});

test('Alt+F opens the search, as in Code', async ({ page }) => {
  const frame = await openHost(page, { text: 'x' });
  await frame.getByRole('textbox', { name: 'Code' }).press('Alt+f');
  await expect(frame.locator('.cm-search')).toBeVisible();
});

test('restores the caret the app remembered and reports where it moves', async ({ page }) => {
  await page.addInitScript(() => {
    window.__registration = { restoreCaret: true, caretOffset: 4 };
  });
  const frame = await openHost(page, { text: 'one\ntwo' });
  await expect(frame.locator('.status-bar')).toContainText('Ln 2, Col 1');
  await frame.getByRole('textbox', { name: 'Code' }).press('ArrowRight');
  await expect.poll(async () => (await hostLogs(page, 'caret-offset')).length).toBeGreaterThan(0);
});

test('keeps the language picked for the note in the Code editor', async ({ page }) => {
  await page.addInitScript(() => {
    window.__components = { 'code-editor-uuid': { mode: 'Django' } };
  });
  const frame = await openHost(page, { text: '{% if a %}b{% endif %}' });
  await expect(frame.getByLabel('Language')).toHaveValue('Django');
});

test('settings change the font, indentation, white space and minimap', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const frame = await openHost(page, { text: 'a b', opaqueOrigin: true });
  const code = frame.getByRole('textbox', { name: 'Code' });
  const size = () =>
    frame.locator('.cm-editor').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await size();
  await frame.getByRole('button', { name: 'Settings' }).click();
  await frame.getByLabel('Font size').selectOption('150');
  await frame.getByLabel('Indentation').selectOption('4');
  await frame.getByLabel('Show white space').check();
  await frame.getByLabel('Minimap').check();
  await frame.getByRole('button', { name: 'Close' }).click();
  expect(await size()).toBeCloseTo(before * 1.5, 0);
  await expect(frame.locator('.cm-highlightSpace')).toHaveCount(1);
  await expect(frame.locator('.cm-minimap-gutter')).toBeVisible();
  await code.press('Home');
  await code.press('Tab');
  await expect.poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text).toBe('    a b');
  expect(errors).toEqual([]);
});

test('Tab accepts a suggestion and Enter still breaks the line', async ({ page }) => {
  const frame = await openHost(page, { text: 'deployment\n' });
  await frame.getByRole('textbox', { name: 'Code' }).press('Control+End');
  await page.keyboard.type('depl');
  await expect(frame.locator('.cm-tooltip-autocomplete')).toBeVisible();
  // CodeMirror ignores keys for a moment after the list opens.
  await page.waitForTimeout(150);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text)
    .toBe('deployment\ndeployment\n');
});

test('Emacs keys move and kill', async ({ page }) => {
  const frame = await openHost(page, { text: 'kill me', componentData: { keys: 'emacs' } });
  await expect(frame.locator('.cm-emacsMode, .cm-emacs-mode').first()).toBeAttached();
  const code = frame.getByRole('textbox', { name: 'Code' });
  await code.press('Control+a');
  await code.press('Control+k');
  await expect.poll(async () => (await hostLogs(page, 'save-items')).at(-1)?.text).toBe('');
});

test('a change from another device keeps the caret in place', async ({ page }) => {
  const frame = await openHost(page, { text: 'one\ntwo\nthree' });
  const code = frame.getByRole('textbox', { name: 'Code' });
  await code.press('Control+Home');
  await code.press('ArrowDown');
  await code.press('End');
  await page.evaluate(() => window.sendNote('n1', 'zero\none\ntwo\nthree'));
  await expect(code).toContainText('zero');
  await expect(frame.locator('.status-bar')).toContainText('Ln 3, Col 4');
});

test('copying a generated value says so', async ({ page }) => {
  const frame = await openHost(page, { text: 'x' });
  await frame.getByRole('button', { name: 'Commands' }).click();
  await frame.getByRole('option', { name: 'Generate UUID' }).click();
  await frame.getByRole('dialog').getByRole('button', { name: 'Copy' }).click();
  await expect(frame.getByRole('status')).toHaveText('UUID copied');
});
