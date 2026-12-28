import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';
import type { TransactionType } from '@compta/contracts';

type StarterSet = {
  name: () => string;
  categories: Record<TransactionType, (() => string)[]>;
};

export const starterSets: StarterSet[] = [
  {
    name: m.starter_personal,
    categories: {
      income: [m.starter_salary, m.starter_other_income],
      expense: [
        m.starter_food,
        m.starter_housing,
        m.starter_utilities,
        m.starter_phone_internet,
        m.starter_transport,
        m.starter_health,
        m.starter_education,
        m.starter_leisure,
        m.starter_other_expenses,
      ],
    },
  },
  {
    name: m.starter_transport_business,
    categories: {
      income: [m.starter_transport_income],
      expense: [
        m.starter_fuel,
        m.starter_maintenance,
        m.starter_parts,
        m.starter_tolls_parking,
        m.starter_insurance,
        m.starter_wages,
        m.starter_taxes,
      ],
    },
  },
];

export function missingCategories(set: StarterSet, existing: Category[]) {
  return (['income', 'expense'] as const).flatMap((type) =>
    set.categories[type]
      .map((name) => ({ name: name(), type }))
      .filter(
        ({ name }) =>
          !existing.some(
            (category) =>
              !category.isArchived &&
              category.type === type &&
              category.name.toLowerCase() === name.toLowerCase(),
          ),
      ),
  );
}
