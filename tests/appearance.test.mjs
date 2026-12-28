import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readPreference, resolveScheme, writePreference } from '../src/theme/appearance.ts';
import { palettes } from '../src/theme/palette.ts';
import tailwind from '../tailwind.config.js';

const brand = tailwind.theme.extend.colors.brand;

test('appearance follows the system, persists overrides, and surfaces storage errors', async () => {
  const values = new Map();
  const storage = {
    async getItem(key) { return values.get(key) ?? null; },
    async setItem(key, value) { values.set(key, value); },
  };
  assert.equal(await readPreference(storage), 'system');
  assert.equal(resolveScheme('system', 'dark'), 'dark');
  assert.equal(resolveScheme('system', 'light'), 'light');
  await writePreference(storage, 'dark');
  assert.equal(await readPreference(storage), 'dark');
  assert.equal(resolveScheme(await readPreference(storage), 'light'), 'dark');
  await writePreference(storage, 'light');
  assert.equal(resolveScheme(await readPreference(storage), 'dark'), 'light');
  await writePreference(storage, 'system');
  assert.equal(resolveScheme(await readPreference(storage), 'dark'), 'dark');
  await writePreference(storage, 'invalid');
  await assert.rejects(readPreference(storage), /Invalid appearance preference/);
  const failedStorage = {
    async getItem() { throw new Error('read failed'); },
    async setItem() { throw new Error('write failed'); },
  };
  await assert.rejects(readPreference(failedStorage), /read failed/);
  await assert.rejects(writePreference(failedStorage, 'dark'), /write failed/);
});

function rgb(hex) {
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
}

function surfaceOver(surface, background) {
  const match = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(surface);
  assert.ok(match, `Expected RGBA color: ${surface}`);
  const alpha = Number(match[4]);
  return rgb(background).map((channel, index) => Number(match[index + 1]) / 255 * alpha + channel * (1 - alpha));
}

function contrast(foreground, background) {
  const luminance = (channels) => channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const a = luminance(typeof foreground === 'string' ? rgb(foreground) : foreground);
  const b = luminance(typeof background === 'string' ? rgb(background) : background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('text has at least 4.5:1 contrast on glass, controls and badges', () => {
  for (const [scheme, colors] of Object.entries(palettes)) {
    assert.notEqual(colors.accent, colors.muted, `${scheme} active tabs must remain distinguishable`);
    const checks = [
      ['primary', colors.onPrimary, brand],
      ['disabled', colors.disabledText, colors.disabledSurface],
      ['selected', colors.accent, colors.accentSurface],
      ['input text', colors.text, colors.input],
      ['input hint', colors.muted, colors.input],
      ['badge', colors.text, colors.badge],
      ['accepted badge', colors.success, colors.successSurface],
      ['cancelled and rejected badge', colors.destructive, colors.destructiveSurface],
      ['filled accept button', colors.onPrimary, colors.successFill],
      ['filled reject and cancel buttons', colors.onPrimary, colors.destructiveFill],
      ['filled edit icon', colors.muted, colors.badge],
    ];
    for (const background of [...colors.gradient, '#000000', '#FFFFFF']) {
      const surface = surfaceOver(colors.surface, background);
      checks.push(['glass text', colors.text, surface], ['glass secondary', colors.muted, surface],
        ['glass error', colors.error, surface]);
    }
    for (const background of colors.gradient) {
      checks.push(['background text', colors.text, background], ['background secondary', colors.muted, background],
        ['background error', colors.error, background]);
    }
    for (const [label, foreground, background] of checks) {
      const ratio = contrast(foreground, background);
      assert.ok(ratio >= 4.5, `${scheme} ${label} contrast is ${ratio.toFixed(2)}:1`);
    }
    for (const background of colors.gradient) {
      const ratio = contrast(brand, surfaceOver(colors.surface, background));
      assert.ok(ratio >= 3, `${scheme} today ring contrast is ${ratio.toFixed(2)}:1`);
    }
  }
});
