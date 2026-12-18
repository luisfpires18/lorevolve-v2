import { expect, type Page } from '@playwright/test';
const colours = [
  '#136c73',
  '#5d325e',
  '#d76213',
  '#0c5136',
  '#43599e',
  '#33698b',
  '#807542',
  '#29797e',
  '#b92635',
];
const glyphs = [
  'M0 130 V-125 L68 -48 L0 23 L-68 -48 L0 -125 M-85 30 L0 90 L85 30',
  'M0 134V-128L70 -60L-70 74 M-81 -45 L0 42',
  'M0 103 L-80 25L0 -115L82 25 Z M0 -120V131 M-115 25H115',
  'M-85 94V-100L87 92V-95 M-85 16H87',
  'M-96 -70L93 71L0 132L-96 71L96 -70 M0 -133V36',
  'M0 -130L-88 -10L0 111L88 -10Z M-88 -10H88 M0 -10V-95',
  'M-121 -49L0 77L121 -49 M-75 66L0 131L75 66 M0 77V-125',
  'M0 120L-83 -68L0 -116L83 -68Z M0 120V-116 M-111 -10H111',
  'M0 -136V104 M-93 70H93 M-72 -20L0 -106L72 -20 M-38 103L0 135L38 103',
];

export async function rune(page: Page, index = 0) {
  const data = await page.evaluate(
    ({ i, glyphs, colours }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 600;
      const c = canvas.getContext('2d');
      if (!c) throw new Error('Canvas unavailable');
      const ground = c.createRadialGradient(450, 300, 30, 450, 300, 480);
      ground.addColorStop(0, colours[i] ?? '#136c73');
      ground.addColorStop(1, '#021525');
      c.fillStyle = ground;
      c.fillRect(0, 0, 900, 600);
      c.strokeStyle = '#ffda8c';
      c.translate(450, 300);
      for (const radius of [160, 170, 230]) {
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, radius, 0, Math.PI * 2);
        c.stroke();
      }
      for (let n = 0; n < 48; n++) {
        c.beginPath();
        c.moveTo(0, 177);
        c.lineTo(0, n % 4 ? 188 : 220);
        c.stroke();
        c.rotate(Math.PI / 24);
      }
      c.lineWidth = 13;
      c.lineJoin = 'round';
      c.stroke(new Path2D(glyphs[i]));
      return canvas.toDataURL().split(',')[1] ?? '';
    },
    { i: index, glyphs, colours },
  );
  return { name: 'tide.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}
export async function crossPage(page: Page) {
  await page.setViewportSize({ width: 1280, height: 600 });
  const entries = page.locator('button[id^="preview-"]');
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeEnabled();
  const count = await entries.count();
  const last = await entries.last().getAttribute('id');
  await entries.last().click();
  await page.keyboard.press('ArrowRight');
  const dialog = page.getByRole('dialog', { name: 'Quick preview' });
  await expect(dialog.getByRole('status')).toHaveText(String(count + 1) + ' of 9');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(entries.last()).toHaveAttribute('id', last ?? '');
  await expect(entries.last()).toBeFocused();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const anchor = await entries.first().getAttribute('id');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(entries).toHaveCount(9);
  await expect(page.locator('[id="' + String(anchor) + '"]')).toBeVisible();
}

export async function insertMentionAndMoveFocus(page: Page) {
  const origin = page.getByLabel('Origin');
  // Move on as soon as the suggestion disappears, before the next animation frame.
  await origin.evaluate((input) => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('[aria-label="Mention suggestions"]')) return;
      observer.disconnect();
      input.focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole('button', { name: 'Rune of Returning', exact: true }).click();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          resolve();
        }),
      ),
  );
  await expect(origin).toBeFocused();
  await page.keyboard.type('Arkazia');
  await expect(origin).toHaveValue('Arkazia');
}
