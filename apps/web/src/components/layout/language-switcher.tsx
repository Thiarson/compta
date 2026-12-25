import { SegmentedControl } from '@/components/ui/segmented-control';
import { languages } from '@/lib/languages';
import { m } from '@/paraglide/messages';
import { getLocale, setLocale } from '@/paraglide/runtime';

export function LanguageSwitcher() {
  return (
    <div className="flex justify-center">
      <SegmentedControl
        label={m.language()}
        options={languages}
        value={getLocale()}
        // reloads the page, so every text and date is rendered in the new language
        onValueChange={(locale) => setLocale(locale)}
      />
    </div>
  );
}
