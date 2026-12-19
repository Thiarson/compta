import { onTestFinished, vi } from 'vitest';

// jsdom has no object URLs and can't download: record what the page would have saved instead.
export function mockDownloads() {
  const saved: { filename: string; href: string }[] = [];
  const createObjectURL = vi.fn<(file: Blob) => string>(() => 'blob:download');
  const revokeObjectURL = vi.fn<(url: string) => void>();

  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;

  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ filename: this.download, href: this.href });
  });

  onTestFinished(() => {
    URL.createObjectURL = original.create;
    URL.revokeObjectURL = original.revoke;
    click.mockRestore();
  });

  return { saved, createObjectURL, revokeObjectURL };
}
