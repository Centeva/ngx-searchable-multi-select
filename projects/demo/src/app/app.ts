import { Component, effect, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { FormControl, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { SearchableMultiSelectComponent } from 'ngx-searchable-multi-select';

type Facility = { id: number; name: string };
type Choice = { label: string; value: string };

const FACILITIES: Facility[] = Array.from({ length: 200 }, (_, i) => ({ id: i + 1, name: `Facility ${i + 1}` }));

const FRUITS: Choice[] = ['Apple', 'Apricot', 'Banana', 'Blackberry', 'Cherry', 'Grape', 'Mango', 'Orange', 'Papaya', 'Pear'].map(
  name => ({ label: name, value: name.toLowerCase() }),
);

const LONG_LABELS: Choice[] = [
  { label: 'Short', value: 'short' },
  { label: 'A considerably longer option label that will not fit in a narrow field', value: 'long-1' },
  { label: 'Another extremely long option label used to check truncation and horizontal scrolling', value: 'long-2' },
];

const COLUMNS = ['Region', 'Site', 'Owner', 'Status', 'Category', 'Reviewer', 'Priority', 'Program'];

const COLUMN_OPTIONS: Record<string, Choice[]> = Object.fromEntries(
  COLUMNS.map(column => [
    column,
    [
      ...Array.from({ length: 12 }, (_, i) => ({ label: `${column} ${i + 1}`, value: `${column}-${i + 1}` })),
      { label: `${column} with an unusually long value that is wider than the column`, value: `${column}-long` },
    ],
  ]),
);

const ROWS = Array.from({ length: 40 }, (_, row) =>
  Object.fromEntries(COLUMNS.map(column => [column, `${column} ${(row % 12) + 1}`])),
);

@Component({
  selector: 'app-root',
  imports: [SearchableMultiSelectComponent, ReactiveFormsModule, FormsModule, JsonPipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly facilities = FACILITIES;
  protected readonly fruits = FRUITS;
  protected readonly longLabels = LONG_LABELS;
  protected readonly columns = COLUMNS;
  protected readonly columnOptions = COLUMN_OPTIONS;
  protected readonly rows = ROWS;
  protected readonly facilityCtrl = new FormControl<number[]>([3, 7], { validators: Validators.required, nonNullable: true });
  protected readonly facilityError = (errors: ValidationErrors) => (errors['required'] ? 'Pick at least one facility' : '');
  protected readonly dark = signal(false);
  protected readonly searchLog = signal<string[]>([]);
  protected readonly columnFilters: Record<string, string[]> = {};
  protected longValue: string[] = [];
  protected fruitValue: string[] = [];
  protected selectedFacilities: Facility[] = [];

  constructor() {
    effect(() => document.documentElement.classList.toggle('dark', this.dark()));
  }

  protected get selectedFacilityNames(): string {
    return this.selectedFacilities.map(facility => facility.name).join(', ');
  }

  protected logSearch(term: string): void {
    this.searchLog.update(log => [...log, term]);
  }
}
