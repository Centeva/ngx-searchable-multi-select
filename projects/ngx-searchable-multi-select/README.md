# ngx-searchable-multi-select

A searchable multi-select for Angular Material. Type to filter, tick as many options as you like, and bind it to a reactive form or `ngModel`.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/Centeva/ngx-searchable-multi-select?file=projects/demo/src/app/app.html)

- Virtual scrolling, so thousands of options stay fast
- Works with `formControl`, `formControlName` and `ngModel`
- Keyboard navigation and screen-reader support (ARIA combobox pattern)
- Optional "Select all" that respects the current search
- Values keep their type: numeric IDs come back as numbers
- Themed from your Angular Material 3 theme, including dark mode

## Install

```bash
npm install ngx-searchable-multi-select
```

Peer dependencies: `@angular/core`, `@angular/common`, `@angular/forms`, `@angular/cdk` and `@angular/material` 21 or 22, and `rxjs` 7.

The clear button uses the `close` Material icon, so load the Material Icons font if your app doesn't already:

```html
<link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet">
```

## Quick start

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SearchableMultiSelectComponent } from 'ngx-searchable-multi-select';

@Component({
  selector: 'app-facility-filter',
  imports: [SearchableMultiSelectComponent, ReactiveFormsModule],
  template: `
    <ngx-searchable-multi-select
      [options]="facilities"
      labelKey="name"
      valueKey="id"
      label="Facilities"
      [formControl]="facilityIds" />
  `,
})
export class FacilityFilterComponent {
  facilities = [
    { id: 1, name: 'North plant' },
    { id: 2, name: 'South plant' },
  ];
  facilityIds = new FormControl<number[]>([], { nonNullable: true });
}
```

If your options already look like `{ label, value }`, you can leave out `labelKey` and `valueKey`.

## Inputs

| Input | Type | Default | Description |
|---|---|---|---|
| `options` | `readonly T[]` | `[]` | The options to choose from |
| `labelKey` | `string` | `'label'` | Property shown in the list and the field |
| `valueKey` | `string` | `'value'` | Property stored in the form value |
| `label` | `string` | `''` | Floating label; hidden when empty |
| `ariaLabel` | `string` | `''` | Accessible name for the search box when there is no visible `label` |
| `fieldClass` | `string` | `''` | Classes added to the inner Material form field, for example your app's own form-field styles (`fieldClass="match-bootstrap"`) |
| `placeholder` | `string` | `'Search...'` | Placeholder in the search box |
| `tooltip` | `string` | `''` | Tooltip on the search box |
| `noResultsText` | `string` | `'No results found'` | Shown when nothing matches |
| `selectedText` | `(count: number) => string` | `` n => `${n} selected` `` | Field text when two or more are selected |
| `clearLabel` | `string` | `'Clear selection'` | Screen-reader label of the clear button |
| `showSelectAll` | `boolean` | `false` | Adds a "Select all" row |
| `selectAllText` | `string` | `'Select all'` | Text of the select-all row |
| `optionOverflow` | `'ellipsis' \| 'scroll'` | `'ellipsis'` | Long labels are cut off with "…" (full text on hover), or shown in full with horizontal scrolling |
| `blockScroll` | `boolean` | `true` | While the list is open, the mouse wheel and touch scrolling do nothing anywhere on the page except inside the list, and the first click outside only closes the list (it doesn't reach what you clicked), like an Angular Material select. Set to `false` to let the page scroll (the list then closes) and to let clicks outside go through as well as close the list. Ctrl + mouse wheel (browser zoom) and two-finger pinch-zoom still work. Changing it while the list is open takes effect the next time it opens |
| `appearance` | `'outline' \| 'fill'` | `'outline'` | Material form-field appearance |
| `searchDebounce` | `number` | `300` | Milliseconds of quiet before `searchChange` fires. Invalid values fall back to 300; `0` means no debounce. |
| `errorText` | `((errors: ValidationErrors) => string) \| null` | `null` | Error message shown under the field while it is in error; see [Validation](#validation) |
| `required` | `boolean` | `false` | Shows the required asterisk. Not needed when the control has `Validators.required`. Next to `ngModel`, `formControl` or `formControlName`, the attribute also adds Angular's required validator to the control |

## Outputs

| Output | Payload | When |
|---|---|---|
| `selectionChange` | `TValue[]` | The user changes the selection (tick, select all, clear) |
| `selectedOptionsChange` | `T[]` | Alongside `selectionChange`, with the selected option objects in `options` order. Selected values that match no option are left out |
| `searchChange` | `string` | The search text settles. Emits `''` when the search is cleared or the panel closes after a search, and at once from `reset()` when the last text it sent was a search. Never emits the same text twice in a row |

## Methods

Get the component with `viewChild(SearchableMultiSelectComponent)`.

| Method | Effect |
|---|---|
| `open()` | Opens the panel |
| `close()` | Closes the panel |
| `clear()` | Empties the selection and reports the change |
| `reset()` | Empties the selection and search, closes, and reports no selection change |

`clear()` empties the selection and reports the change but leaves the panel as it is; `reset()` is for resetting a form: it empties everything, closes the panel and reports no selection change. If `searchChange` last sent a search, `reset()` sends `''` straight away, so your page stops filtering by it; otherwise it sends nothing.

`clear()` and `reset()` also work on a disabled field when called from code.

## Keyboard

Focus stays in the search box.

| Key | Effect |
|---|---|
| `↓` / `↑` | Open the panel (highlighting the first or last row), then move the highlight. With `showSelectAll`, the first row is "Select all" |
| `PageDown` / `PageUp` | Move the highlight five rows (panel open only) |
| `Enter` | Open the panel; when it is open, tick or untick the highlighted row and keep the panel open |
| `Esc` | Close the panel and clear the search. While the panel is open the key stops there, so a surrounding dialog stays open; press `Esc` again to close the dialog |
| `Tab` | Close the panel and move on |

Clicking the field toggles the panel; clicking anywhere outside closes it.

When you tab into the field, its text is selected, so typing starts a new search.

## Behaviour notes

- When the panel opens, selected options are listed first. The order then stays put until it closes.
- While the list is open, the mouse wheel and touch scrolling do nothing anywhere on the page except inside the list, and the first click outside only closes the list: it doesn't reach what you clicked, like an Angular Material select. Clicking into the search text or the clear button works as normal. Scrolling inside the list stops at its ends. If a surrounding container is scrolled anyway (for example by dragging its scrollbar), the list closes. Right-click or middle-click outside closes the list, and that click still reaches the page. With `[blockScroll]="false"` the page and surrounding containers scroll and close the list, and clicks outside close it and go through to what you clicked.
- "Select all" acts on the options that match the current search.
- In a flex or grid layout, give the component a width (for example `style="width: 100%"`).
- Give the field a name: set `label`, or `ariaLabel` when a visible label doesn't fit (for example under a heading). Without either, screen readers only have the placeholder to announce.
- Pressing `Enter` in the field toggles the highlighted option; it never submits a surrounding `<form>`.
- Clicking inside the open list keeps focus in the search box, so you can keep using the keyboard.
- Pass a stable `options` array. Creating a new array on every change detection (for example `[options]="items.map(...)"` in a template) makes the component recompute its list each time.

## Validation

The field mirrors your form control's validity. When the control is invalid and touched, or its form has been submitted, the field turns red and shows the text returned by `errorText`:

```html
<ngx-searchable-multi-select
  [options]="facilities"
  labelKey="name"
  valueKey="id"
  label="Facilities"
  [formControl]="facilityIds"
  [errorText]="facilityError" />
```

```ts
facilityIds = new FormControl<number[]>([], { validators: Validators.required, nonNullable: true });
facilityError = (errors: ValidationErrors) => (errors['required'] ? 'Pick at least one facility' : '');
```

- If you provide your own `ErrorStateMatcher` (for example `ShowOnDirtyErrorStateMatcher`), the field uses it to decide when to show the error.
- The label shows the required asterisk when the control has `Validators.required` or the field has the `required` attribute.
- The control is marked touched when the search box loses focus or the panel closes, but not when the field is disabled while open.
- The search box carries the native `required` attribute when the field is required, so the browser's own form validation may flag an empty search box. Angular forms add `novalidate`, so this only matters in forms using `ngNativeValidate`.

## TypeScript

Angular infers the option type from `[options]`, so `selectedOptionsChange` gives you fully typed option objects in a template:

```html
<ngx-searchable-multi-select [options]="facilities" labelKey="name" valueKey="id" (selectedOptionsChange)="selectedFacilities = $event" />
```

Angular can't infer the value type from a template, so `selectionChange` values are typed `unknown[]` when bound in a template. Use `selectedOptionsChange` or the form control's typed value instead.

## Theming

Colours come from your Angular Material 3 theme. Override any of these CSS variables to change them:

| Variable | Default |
|---|---|
| `--smsc-panel-bg` | `--mat-sys-surface-container` |
| `--smsc-panel-text` | `--mat-sys-on-surface` |
| `--smsc-selected-bg` | `--mat-sys-secondary-container` |
| `--smsc-active-bg` | `--mat-sys-on-surface` at 8% |
| `--smsc-muted-text` | `--mat-sys-on-surface-variant` |
| `--smsc-checkbox-color` | Your Material theme's primary colour |

`--smsc-active-bg` colours the highlighted row, whether it was reached with the mouse or the keyboard. It is drawn as a `background-image` layered over the selected colour, so a highlighted row's computed `background-color` still shows the selected (or transparent) colour.

`--smsc-checkbox-color` colours ticked checkboxes, in the option rows and the select-all row.

## Migrating from the in-app copy

| Before | After |
|---|---|
| `<app-searchable-multi-select>` | `<ngx-searchable-multi-select>` |
| `displayProperty="Name"` | `labelKey="Name"` |
| `valueProperty="…"` | `valueKey="…"` (set it explicitly; the default is now `'value'`) |
| `placeholder="Facility"` | `label="Facility"` |
| `[initialValues]="…"` | `[ngModel]="…"` or a form control |
| `(textSearch)` | `(searchChange)`. It fires even while options are ticked and sends `''` when the list closes after a search; if your page should only search while nothing is ticked, check that in your handler |
| long names scrolled sideways (trp column filters) | add `optionOverflow="scroll"` |
| the component stretched to 100% width | give it a width, e.g. `style="width: 100%"` |
| IDs coerced with `String(...)` inside the component | values now keep their type. If your API or saved data uses strings, give the component string values, e.g. `options.map(o => ({ ...o, Id: String(o.Id) }))` |

## Known limitations

- With `optionOverflow="scroll"`, only the rows on screen are drawn, so the horizontal scroll width can change as you scroll down past a long label.

## Licence

MIT
