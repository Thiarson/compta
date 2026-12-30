import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

import type { Page } from '@playwright/test';

export async function expectNoA11yViolations(page: Page, { exclude = [] as string[] } = {}) {
  // a dialog that is fading out has no real contrast
  await page.waitForFunction(
    "document.getAnimations().every(({ playState }) => playState !== 'running')",
  );
  const builder = exclude.reduce(
    (axe, selector) => axe.exclude(selector),
    new AxeBuilder({ page }),
  );
  const { violations } = await builder.analyze();

  expect(
    violations.map(
      (violation) =>
        `${violation.id}: ${violation.help} -> ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

// Known, accepted-for-now findings, kept narrow so any new violation still fails the test:
export const KNOWN_ISSUES = [
  // Sonner's default colours, just under the 4.5:1 contrast minimum
  '[data-sonner-toast]',
];
