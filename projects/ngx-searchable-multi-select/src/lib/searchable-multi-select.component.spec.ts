import { BlockScrollStrategy, CloseScrollStrategy } from '@angular/cdk/overlay';
import { ViewportRuler } from '@angular/cdk/scrolling';
import { Component, NgZone } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ErrorStateMatcher, ShowOnDirtyErrorStateMatcher } from '@angular/material/core';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { SearchableMultiSelectComponent } from './searchable-multi-select.component';

type Fruit = { label: string; value: string; id: number };

const OPTIONS: Fruit[] = [
  { label: 'Apple', value: 'apple', id: 1 },
  { label: 'Banana', value: 'banana', id: 2 },
  { label: 'Cherry', value: 'cherry', id: 3 },
];

const atLeastTwo = (control: AbstractControl): ValidationErrors | null =>
  (control.value?.length ?? 0) >= 2 ? null : { atLeastTwo: true };

const fruitError = (errors: ValidationErrors) => {
  if (errors['required']) return 'Pick at least one';
  if (errors['atLeastTwo']) return 'Pick two';
  return '';
};

@Component({
  imports: [SearchableMultiSelectComponent, ReactiveFormsModule],
  template: `
    <ngx-searchable-multi-select
      [options]="options"
      label="Fruit"
      [formControl]="ctrl"
      [errorText]="errorText"
      (selectedOptionsChange)="picked = $event" />
  `,
})
class ReactiveHost {
  readonly options = OPTIONS;
  readonly ctrl = new FormControl<string[]>([], { validators: Validators.required, nonNullable: true });
  readonly errorText = fruitError;
  picked: Fruit[] = [];
}

@Component({
  imports: [SearchableMultiSelectComponent, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <ngx-searchable-multi-select [options]="options" label="Fruit" formControlName="fruit" [errorText]="errorText" />
    </form>
  `,
})
class FormGroupHost {
  readonly options = OPTIONS;
  readonly form = new FormGroup({
    fruit: new FormControl<string[]>([], { validators: Validators.required, nonNullable: true }),
  });
  readonly errorText = fruitError;
}

@Component({
  imports: [SearchableMultiSelectComponent, FormsModule],
  template: `<ngx-searchable-multi-select [options]="options" label="Fruit" [(ngModel)]="value" />`,
})
class NgModelHost {
  readonly options = OPTIONS;
  value: string[] = ['banana'];
}

@Component({
  imports: [SearchableMultiSelectComponent, FormsModule],
  template: `<ngx-searchable-multi-select [options]="options" label="Fruit" name="f" required [(ngModel)]="value" />`,
})
class RequiredNgModelHost {
  readonly options = OPTIONS;
  value: string[] = [];
}

@Component({
  imports: [SearchableMultiSelectComponent, ReactiveFormsModule],
  template: `<ngx-searchable-multi-select [options]="options" label="Fruit" required [formControl]="ctrl" />`,
})
class ComposedRequiredHost {
  readonly options = OPTIONS;
  readonly ctrl = new FormControl<string[]>([], {
    validators: Validators.compose([Validators.required]),
    nonNullable: true,
  });
}

@Component({
  imports: [SearchableMultiSelectComponent, ReactiveFormsModule],
  providers: [{ provide: ErrorStateMatcher, useClass: ShowOnDirtyErrorStateMatcher }],
  template: `
    <ngx-searchable-multi-select [options]="options" label="Fruit" [formControl]="ctrl" [errorText]="errorText" />
  `,
})
class DirtyMatcherHost {
  readonly options = OPTIONS;
  readonly ctrl = new FormControl<string[]>([], { validators: atLeastTwo, nonNullable: true });
  readonly errorText = fruitError;
}

describe('SearchableMultiSelectComponent', () => {
  let fixture: ComponentFixture<SearchableMultiSelectComponent<Fruit, unknown>>;
  let component: SearchableMultiSelectComponent<Fruit, unknown>;

  const create = (inputs: Record<string, unknown> = {}) => {
    fixture = TestBed.createComponent(SearchableMultiSelectComponent<Fruit, unknown>);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('options', OPTIONS);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };
  const input = () => fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const clearButton = () => fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  const wrapper = () => fixture.nativeElement.querySelector('.smsc-wrapper') as HTMLElement;
  const panel = () => document.querySelector<HTMLElement>('.smsc-panel');
  const optionRows = () => [...document.querySelectorAll<HTMLElement>('.smsc-option:not(.smsc-select-all)')];
  const labels = (options: readonly Fruit[]) => options.map(o => o.label);
  const type = (text: string) => {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const open = () => {
    component.open();
    fixture.detectChanges();
  };
  const openAndRenderRows = async () => {
    open();
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchableMultiSelectComponent],
    }).compileComponents();
    create();
  });

  describe('selection', () => {
    it('toggles a value on and off', () => {
      component['toggleOption'](OPTIONS[0], true);
      expect(component['isSelected'](OPTIONS[0])).toBe(true);
      component['toggleOption'](OPTIONS[0], false);
      expect(component['isSelected'](OPTIONS[0])).toBe(false);
    });

    it('reports changes to the form and to selectionChange', () => {
      const onChange = vi.fn();
      const emitted: unknown[][] = [];
      component.registerOnChange(onChange);
      component.selectionChange.subscribe(v => emitted.push(v));
      component['toggleOption'](OPTIONS[0], true);
      expect(onChange).toHaveBeenCalledWith(['apple']);
      expect(emitted).toEqual([['apple']]);
    });

    it('gives the form and selectionChange separate arrays', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component.selectionChange.subscribe(values => values.push('x'));
      component['toggleOption'](OPTIONS[0], true);
      expect(onChange.mock.calls[0][0]).toEqual(['apple']);
    });
  });

  describe('value types', () => {
    beforeEach(() => create({ valueKey: 'id' }));

    it('keeps numeric values as numbers', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component['toggleOption'](OPTIONS[1], true);
      expect(onChange).toHaveBeenCalledWith([2]);
    });

    it('selects options from numeric form values', () => {
      component.writeValue([3]);
      expect(component['isSelected'](OPTIONS[2])).toBe(true);
      expect(input().value).toBe('Cherry');
    });

    it('does not treat a string as the matching number', () => {
      component.writeValue(['3']);
      expect(component['isSelected'](OPTIONS[2])).toBe(false);
    });
  });

  describe('writeValue', () => {
    it('treats null as an empty selection', () => {
      component.writeValue(null);
      expect(component['selectedValues'].size).toBe(0);
      expect(input().value).toBe('');
    });

    it('shows the label of a single selected option', () => {
      component.writeValue(['apple']);
      expect(input().value).toBe('Apple');
    });

    it('shows the count for several selected options', () => {
      component.writeValue(['apple', 'banana']);
      expect(input().value).toBe('2 selected');
    });

    it('shows a single unmatched value as text', () => {
      component.writeValue(['durian']);
      expect(input().value).toBe('durian');
    });

    it('counts unmatched values', () => {
      component.writeValue(['apple', 'durian']);
      expect(input().value).toBe('2 selected');
    });

    it('refreshes the summary when options arrive after the value', () => {
      create({ options: [], valueKey: 'id' });
      component.writeValue([2]);
      expect(input().value).toBe('2');
      fixture.componentRef.setInput('options', OPTIONS);
      fixture.detectChanges();
      expect(input().value).toBe('Banana');
    });

    it('does not report a change', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component.writeValue(['apple']);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps the search text while open and shows the summary once closed', () => {
      open();
      type('ap');
      component.writeValue(['apple']);
      expect(input().value).toBe('ap');
      expect(component['isSelected'](OPTIONS[0])).toBe(true);
      component.close();
      expect(input().value).toBe('Apple');
    });
  });

  describe('text inputs', () => {
    it('renders no label by default and the label when set', () => {
      expect(fixture.nativeElement.querySelector('mat-label')).toBeNull();
      create({ label: 'Fruit' });
      expect(fixture.nativeElement.querySelector('mat-label').textContent.trim()).toBe('Fruit');
    });

    it('uses the placeholder input on the search box', () => {
      expect(input().placeholder).toBe('Search...');
      create({ placeholder: 'Find fruit' });
      expect(input().placeholder).toBe('Find fruit');
    });

    it('shows noResultsText when nothing matches', () => {
      create({ noResultsText: 'Nothing here' });
      open();
      type('zzz');
      expect(panel()!.textContent).toContain('Nothing here');
    });

    it('refreshes the summary when selectedText changes', () => {
      component.writeValue(['apple', 'banana']);
      fixture.componentRef.setInput('selectedText', (n: number) => `${n} fruits`);
      fixture.detectChanges();
      expect(input().value).toBe('2 fruits');
    });

    it('formats the count with selectedText', () => {
      create({ selectedText: (count: number) => `${count} fruits` });
      component.writeValue(['apple', 'banana']);
      expect(input().value).toBe('2 fruits');
    });

    it('labels the clear button with clearLabel', () => {
      expect(clearButton().getAttribute('aria-label')).toBe('Clear selection');
      create({ clearLabel: 'Remove fruit' });
      expect(clearButton().getAttribute('aria-label')).toBe('Remove fruit');
    });

    it('puts the tooltip on the search box', () => {
      create({ tooltip: 'Pick some fruit' });
      const tooltip = fixture.debugElement.query(By.directive(MatTooltip)).injector.get(MatTooltip);
      expect(tooltip.message).toBe('Pick some fruit');
    });

    it('passes appearance to the form field', () => {
      const field = () => fixture.nativeElement.querySelector('mat-form-field') as HTMLElement;
      expect(field().classList).toContain('mat-form-field-appearance-outline');
      create({ appearance: 'fill' });
      expect(field().classList).toContain('mat-form-field-appearance-fill');
    });

    describe('fieldClass', () => {
      const field = () => fixture.nativeElement.querySelector('mat-form-field') as HTMLElement;

      it('adds no extra class by default', () => {
        const defaults = [...field().classList];
        expect(defaults).toContain('smsc-field');
        create({ fieldClass: 'extra' });
        expect([...field().classList].filter(name => !defaults.includes(name))).toEqual(['extra']);
        expect(defaults).not.toContain('extra');
      });

      it('adds the classes alongside the component and Material classes', () => {
        create({ fieldClass: 'match-bootstrap compact' });
        for (const name of ['match-bootstrap', 'compact', 'smsc-field', 'mat-mdc-form-field', 'mat-form-field-appearance-outline']) {
          expect(field().classList).toContain(name);
        }
      });

      it('swaps the classes when the input changes', () => {
        create({ fieldClass: 'match-bootstrap compact' });
        fixture.componentRef.setInput('fieldClass', 'other');
        fixture.detectChanges();
        expect(field().classList).toContain('other');
        expect(field().classList).not.toContain('match-bootstrap');
        expect(field().classList).not.toContain('compact');
        expect(field().classList).toContain('smsc-field');
        expect(field().classList).toContain('mat-form-field-appearance-outline');
      });
    });

    describe('ariaLabel', () => {
      it('is absent by default', () => {
        expect(input().hasAttribute('aria-label')).toBe(false);
      });

      it('names the search box when set', () => {
        create({ ariaLabel: 'Facility' });
        expect(input().getAttribute('aria-label')).toBe('Facility');
      });
    });

    describe('listbox name', () => {
      it('is the label when set', () => {
        create({ label: 'Fruit', ariaLabel: 'Facility' });
        open();
        expect(panel()!.getAttribute('aria-label')).toBe('Fruit');
      });

      it('falls back to ariaLabel', () => {
        create({ ariaLabel: 'Facility' });
        open();
        expect(panel()!.getAttribute('aria-label')).toBe('Facility');
      });

      it('is absent when neither is set', () => {
        open();
        expect(panel()!.hasAttribute('aria-label')).toBe(false);
      });
    });
  });

  describe('panel', () => {
    it('opens and closes', () => {
      open();
      expect(component['isOpen']).toBe(true);
      component.close();
      expect(component['isOpen']).toBe(false);
    });

    it('places selected options first when opening', async () => {
      component.writeValue(['cherry']);
      await openAndRenderRows();
      expect(optionRows()[0].textContent).toContain('Cherry');
    });

    it('keeps the order while open', () => {
      component.writeValue(['cherry']);
      open();
      component['toggleOption'](OPTIONS[0], true);
      expect(labels(component['filteredOptions']())).toEqual(['Cherry', 'Apple', 'Banana']);
    });

    it('shows options that arrive while open', () => {
      create({ options: [] });
      open();
      expect(panel()!.textContent).toContain('No results found');
      fixture.componentRef.setInput('options', OPTIONS);
      fixture.detectChanges();
      expect(component['filteredOptions']()).toHaveLength(3);
      expect(panel()!.textContent).not.toContain('No results found');
    });

    it('filters by label, ignoring case', () => {
      open();
      type('AN');
      expect(labels(component['filteredOptions']())).toEqual(['Banana']);
    });

    it('filters on the first character typed into a closed field', () => {
      type('ch');
      expect(component['isOpen']).toBe(true);
      expect(labels(component['filteredOptions']())).toEqual(['Cherry']);
    });

    it('shows the selection summary again after closing', () => {
      component.writeValue(['apple']);
      open();
      expect(input().value).toBe('');
      component.close();
      expect(input().value).toBe('Apple');
    });

    it('marks the control touched once on close', () => {
      const onTouched = vi.fn();
      component.registerOnTouched(onTouched);
      open();
      component.close();
      fixture.detectChanges();
      component.close();
      expect(onTouched).toHaveBeenCalledTimes(1);
    });

    it('marks the control touched when the search box loses focus', () => {
      const onTouched = vi.fn();
      component.registerOnTouched(onTouched);
      input().dispatchEvent(new FocusEvent('blur'));
      expect(onTouched).toHaveBeenCalled();
    });

    it('stays open and keeps the search when the search box is clicked', () => {
      open();
      type('ap');
      input().click();
      fixture.detectChanges();
      expect(component['isOpen']).toBe(true);
      expect(input().value).toBe('ap');
    });

    it('closes when the field around the search box is clicked', () => {
      open();
      wrapper().click();
      fixture.detectChanges();
      expect(component['isOpen']).toBe(false);
    });

    it('re-measures the list viewport when the list height changes', () => {
      open();
      const checkViewportSize = vi.spyOn(component['viewportRef']!, 'checkViewportSize');
      type('ch');
      expect(checkViewportSize).toHaveBeenCalledTimes(1);
      type('a');
      expect(checkViewportSize).toHaveBeenCalledTimes(2);
      fixture.detectChanges();
      expect(checkViewportSize).toHaveBeenCalledTimes(2);
    });

    it('does not mark the control touched when reset while open', () => {
      const onTouched = vi.fn();
      component.registerOnTouched(onTouched);
      open();
      component.reset();
      fixture.detectChanges();
      expect(onTouched).not.toHaveBeenCalled();
    });

    it('does not mark the control touched when destroyed while open (CDK emits no detach on destroy)', () => {
      const onTouched = vi.fn();
      component.registerOnTouched(onTouched);
      open();
      fixture.destroy();
      expect(onTouched).not.toHaveBeenCalled();
    });

    it('does not throw when opened before the view exists', () => {
      fixture = TestBed.createComponent(SearchableMultiSelectComponent<Fruit, unknown>);
      component = fixture.componentInstance;
      expect(() => component.open()).not.toThrow();
      expect(component['isOpen']).toBe(false);
    });
  });

  describe('clear and reset', () => {
    it('clear empties the selection and reports it', () => {
      component.writeValue(['apple']);
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component.clear();
      expect(onChange).toHaveBeenCalledWith([]);
      expect(input().value).toBe('');
    });

    it('the clear button clears without opening the panel', () => {
      component.writeValue(['apple']);
      fixture.detectChanges();
      clearButton().click();
      expect(component['selectedValues'].size).toBe(0);
      expect(component['isOpen']).toBe(false);
    });

    it('reset empties and closes without reporting a change', () => {
      open();
      component.writeValue(['apple']);
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component.reset();
      expect(onChange).not.toHaveBeenCalled();
      expect(component['selectedValues'].size).toBe(0);
      expect(component['isOpen']).toBe(false);
    });
  });

  describe('disabled state', () => {
    it('disables and enables the search box', () => {
      component.setDisabledState(true);
      expect(input().disabled).toBe(true);
      component.setDisabledState(false);
      expect(input().disabled).toBe(false);
    });

    const disable = () => {
      component.setDisabledState(true);
      fixture.detectChanges();
    };

    it('does not open from a click on the field', () => {
      disable();
      wrapper().click();
      fixture.detectChanges();
      expect(component['isOpen']).toBe(false);
    });

    it('does not open from open()', () => {
      disable();
      open();
      expect(component['isOpen']).toBe(false);
    });

    it('does not open from ArrowDown', () => {
      disable();
      input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      expect(component['isOpen']).toBe(false);
    });

    it('ignores ArrowDown without blocking its default', () => {
      disable();
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      input().dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    });

    it('disables the clear button and drops the pointer cursor', () => {
      component.writeValue(['apple']);
      disable();
      expect(clearButton().disabled).toBe(true);
      expect(wrapper().classList).toContain('smsc-wrapper--disabled');
    });

    it('ignores option toggles', () => {
      disable();
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component['toggleOption'](OPTIONS[0], true);
      component['toggleSelectAll']();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('closes the panel when disabled while open', () => {
      open();
      disable();
      expect(component['isOpen']).toBe(false);
    });

    it('can open again once re-enabled', () => {
      disable();
      component.setDisabledState(false);
      open();
      expect(component['isOpen']).toBe(true);
    });
  });

  describe('option overflow', () => {
    it('ellipsis mode gives each row its full label as a title', async () => {
      await openAndRenderRows();
      expect(optionRows()[0].getAttribute('title')).toBe('Apple');
      expect(panel()!.classList).not.toContain('smsc-panel--scroll');
    });

    it('scroll mode drops the title and marks the panel', async () => {
      create({ optionOverflow: 'scroll' });
      await openAndRenderRows();
      expect(optionRows()[0].getAttribute('title')).toBeNull();
      expect(panel()!.classList).toContain('smsc-panel--scroll');
    });

    // A flex item's min-width defaults to its content, so without these the checkbox grows to its full label and never truncates.
    it('ellipsis mode lets the checkbox and its label shrink below their text width', async () => {
      await openAndRenderRows();
      const checkbox = optionRows()[0].querySelector('mat-checkbox')!;
      expect(getComputedStyle(checkbox).minWidth).toBe('0px');
      expect(getComputedStyle(checkbox).flexShrink).toBe('1');
      expect(getComputedStyle(checkbox.querySelector('.mdc-form-field')!).minWidth).toBe('0px');
      const label = getComputedStyle(checkbox.querySelector('label.mdc-label')!);
      expect(label.minWidth).toBe('0px');
      expect(label.textOverflow).toBe('ellipsis');
    });

    // The CDK positions the content wrapper absolutely, so left alone it shrinks to fit the widest row's full label.
    it('ellipsis mode holds the list content to the width of the list', async () => {
      await openAndRenderRows();
      expect(getComputedStyle(document.querySelector('.cdk-virtual-scroll-content-wrapper')!).width).toBe('100%');
    });

    it('scroll mode lets the list content grow to the longest label', async () => {
      create({ optionOverflow: 'scroll' });
      await openAndRenderRows();
      expect(getComputedStyle(document.querySelector('.cdk-virtual-scroll-content-wrapper')!).width).toBe(
        'max-content',
      );
    });

    it('scroll mode keeps the checkbox and its label at full text width', async () => {
      create({ optionOverflow: 'scroll' });
      await openAndRenderRows();
      const checkbox = optionRows()[0].querySelector('mat-checkbox')!;
      expect(getComputedStyle(checkbox).minWidth).toBe('auto');
      expect(getComputedStyle(checkbox).flexShrink).toBe('0');
      const label = getComputedStyle(checkbox.querySelector('label.mdc-label')!);
      expect(label.minWidth).toBe('auto');
      expect(label.textOverflow).toBe('clip');
      expect(label.overflow).toBe('visible');
    });
  });

  describe('select all', () => {
    const selectAllRow = () => document.querySelector<HTMLElement>('.smsc-select-all');
    const selectAllInput = () => selectAllRow()!.querySelector('input[type="checkbox"]') as HTMLInputElement;

    it('is not shown by default', () => {
      open();
      expect(selectAllRow()).toBeNull();
    });

    it('shows the row with selectAllText', () => {
      create({ showSelectAll: true, selectAllText: 'All fruit' });
      open();
      expect(selectAllRow()!.textContent).toContain('All fruit');
    });

    it('selects only the filtered options, in one change', () => {
      create({ showSelectAll: true });
      const emitted: unknown[][] = [];
      component.selectionChange.subscribe(v => emitted.push(v));
      open();
      type('a');
      selectAllRow()!.click();
      expect(emitted).toEqual([['apple', 'banana']]);
    });

    it('deselects the filtered options when they are all selected', () => {
      create({ showSelectAll: true });
      component.writeValue(['apple', 'banana', 'cherry']);
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      open();
      type('a');
      selectAllRow()!.click();
      expect(onChange).toHaveBeenCalledWith(['cherry']);
    });

    it('shows unchecked, partly checked and checked states', () => {
      create({ showSelectAll: true });
      open();
      expect(selectAllInput().checked).toBe(false);
      expect(selectAllInput().indeterminate).toBe(false);

      component['toggleOption'](OPTIONS[0], true);
      fixture.detectChanges();
      expect(selectAllInput().indeterminate).toBe(true);
      expect(selectAllRow()!.getAttribute('aria-selected')).toBe('false');

      selectAllRow()!.click();
      fixture.detectChanges();
      expect(selectAllInput().checked).toBe(true);
      expect(selectAllRow()!.getAttribute('aria-selected')).toBe('true');
    });

    it('is hidden when nothing matches the search', () => {
      create({ showSelectAll: true });
      open();
      type('zzz');
      expect(selectAllRow()).toBeNull();
    });
  });

  describe('keyboard', () => {
    const press = (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      input().dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    const pressAndRender = async (key: string) => {
      const event = press(key);
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();
      return event;
    };
    const activeId = () => input().getAttribute('aria-activedescendant');
    const optionId = (index: number) => `${component['uid']}-opt-${index}`;

    it('has combobox semantics', () => {
      expect(input().getAttribute('role')).toBe('combobox');
      expect(input().getAttribute('aria-autocomplete')).toBe('list');
      expect(activeId()).toBeNull();
    });

    it('ArrowDown opens the panel and highlights the first option', async () => {
      await pressAndRender('ArrowDown');
      expect(component['isOpen']).toBe(true);
      expect(activeId()).toBe(optionId(0));
      expect(document.getElementById(optionId(0))).not.toBeNull();
    });

    it('ArrowUp opens the panel and highlights the last option', () => {
      press('ArrowUp');
      expect(activeId()).toBe(optionId(2));
    });

    it('arrow keys move the highlight and stop at the ends', () => {
      press('ArrowDown');
      press('ArrowDown');
      expect(activeId()).toBe(optionId(1));
      press('ArrowDown');
      press('ArrowDown');
      expect(activeId()).toBe(optionId(2));
      press('ArrowUp');
      press('ArrowUp');
      press('ArrowUp');
      expect(activeId()).toBe(optionId(0));
    });

    it('page keys jump and stop at the ends', () => {
      press('ArrowDown');
      press('PageDown');
      expect(activeId()).toBe(optionId(2));
      press('PageUp');
      expect(activeId()).toBe(optionId(0));
    });

    it('page keys do nothing while closed', () => {
      press('PageDown');
      expect(component['isOpen']).toBe(false);
    });

    it('arrow keys prevent the default caret movement', () => {
      expect(press('ArrowDown').defaultPrevented).toBe(true);
    });

    it('marks the highlighted row', async () => {
      await pressAndRender('ArrowDown');
      expect(optionRows()[0].classList).toContain('smsc-option--active');
      expect(optionRows()[1].classList).not.toContain('smsc-option--active');
    });

    it('Enter toggles the highlighted option and keeps the panel open', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      press('ArrowDown');
      const event = press('Enter');
      expect(onChange).toHaveBeenCalledWith(['apple']);
      expect(component['isOpen']).toBe(true);
      expect(event.defaultPrevented).toBe(true);
    });

    it('Enter with nothing highlighted changes nothing', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      open();
      press('Enter');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('Enter opens a closed panel', () => {
      press('Enter');
      expect(component['isOpen']).toBe(true);
    });

    it('Escape closes the panel and stops the event', () => {
      const parentListener = vi.fn();
      fixture.nativeElement.addEventListener('keydown', parentListener);
      open();
      press('Escape');
      expect(component['isOpen']).toBe(false);
      expect(parentListener).not.toHaveBeenCalled();
    });

    it('Escape on a closed field lets the event through', () => {
      const parentListener = vi.fn();
      fixture.nativeElement.addEventListener('keydown', parentListener);
      press('Escape');
      expect(parentListener).toHaveBeenCalled();
    });

    it('Tab closes the panel without blocking focus movement', () => {
      open();
      const event = press('Tab');
      expect(component['isOpen']).toBe(false);
      expect(event.defaultPrevented).toBe(false);
    });

    it('typing moves the highlight to the first match', () => {
      press('ArrowDown');
      press('ArrowDown');
      type('an');
      expect(activeId()).toBe(optionId(0));
    });

    it('hovering a row moves the highlight there', async () => {
      await openAndRenderRows();
      optionRows()[2].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      fixture.detectChanges();
      expect(activeId()).toBe(optionId(2));
    });

    it('hovering the select-all row moves the highlight there', () => {
      create({ showSelectAll: true });
      open();
      document.querySelector('.smsc-select-all mat-checkbox')!.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      fixture.detectChanges();
      expect(activeId()).toBe(`${component['uid']}-all`);
    });

    it('does not mark the view for check again while the pointer stays on the same row', async () => {
      await openAndRenderRows();
      const markForCheck = vi.spyOn(component['cdr'], 'markForCheck');
      optionRows()[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      optionRows()[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      expect(markForCheck).toHaveBeenCalledTimes(1);
    });

    // In a zone.js app a listener added inside the zone runs change detection for the whole app on every pixel moved.
    it('listens for row hover outside the Angular zone', async () => {
      let outsideZone = false;
      const zone = TestBed.inject(NgZone);
      const runOutsideAngular = zone.runOutsideAngular.bind(zone);
      const zoneSpy = vi.spyOn(zone, 'runOutsideAngular').mockImplementation(fn => {
        outsideZone = true;
        try {
          return runOutsideAngular(fn);
        } finally {
          outsideZone = false;
        }
      });
      const mousemoveListeners: boolean[] = [];
      const add = EventTarget.prototype.addEventListener;
      const addSpy = vi
        .spyOn(EventTarget.prototype, 'addEventListener')
        .mockImplementation(function (this: EventTarget, ...args) {
          if (args[0] === 'mousemove') mousemoveListeners.push(outsideZone);
          return add.apply(this, args);
        });
      try {
        await openAndRenderRows();
      } finally {
        addSpy.mockRestore();
        zoneSpy.mockRestore();
      }
      expect(mousemoveListeners.length).toBeGreaterThan(0);
      expect(mousemoveListeners.every(Boolean)).toBe(true);
    });

    it('stops listening for row hover once the panel closes', async () => {
      await openAndRenderRows();
      const panelEl = panel()!;
      component.close();
      fixture.detectChanges();
      component['activeIndex'] = null;
      panelEl.querySelector('.smsc-option')?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      expect(component['activeIndex']).toBeNull();
    });

    it('reopening starts with nothing highlighted', () => {
      press('ArrowDown');
      component.close();
      open();
      expect(activeId()).toBeNull();
    });

    it('reaches the select-all row above the first option', () => {
      create({ showSelectAll: true });
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      press('ArrowDown');
      expect(activeId()).toBe(`${component['uid']}-all`);
      press('ArrowDown');
      expect(activeId()).toBe(optionId(0));
      press('ArrowUp');
      press('Enter');
      expect(onChange).toHaveBeenCalledWith(['apple', 'banana', 'cherry']);
    });

    it('selects the summary text on focus so typing replaces it', () => {
      component.writeValue(['apple']);
      input().dispatchEvent(new FocusEvent('focus'));
      expect(input().selectionStart).toBe(0);
      expect(input().selectionEnd).toBe(5);
    });

    it('does not select the search text on focus while open', () => {
      open();
      type('ap');
      input().dispatchEvent(new FocusEvent('focus'));
      expect(input().selectionStart).toBe(input().selectionEnd);
    });

    it('selects the summary after Escape so typing replaces it', () => {
      component.writeValue(['apple']);
      input().focus();
      open();
      press('Escape');
      expect(input().value).toBe('Apple');
      expect(input().selectionStart).toBe(0);
      expect(input().selectionEnd).toBe(5);
    });

    it('ignores Enter while an IME composition is in progress', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      press('ArrowDown');
      const event = press('Enter', { isComposing: true });
      expect(event.isComposing).toBe(true);
      expect(onChange).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    });

    it('drops a highlight that no longer points at an option', () => {
      press('ArrowDown');
      press('ArrowDown');
      press('ArrowDown');
      expect(activeId()).toBe(optionId(2));
      fixture.componentRef.setInput('options', OPTIONS.slice(0, 1));
      fixture.detectChanges();
      expect(activeId()).toBeNull();
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      press('Enter');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('drops a select-all highlight once the row is gone', () => {
      create({ showSelectAll: true });
      press('ArrowDown');
      expect(activeId()).toBe(`${component['uid']}-all`);
      fixture.componentRef.setInput('showSelectAll', false);
      fixture.detectChanges();
      expect(activeId()).toBeNull();
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      press('Enter');
      expect(onChange).not.toHaveBeenCalled();
    });

    describe('scrolling the highlight into view', () => {
      const MANY: Fruit[] = Array.from({ length: 50 }, (_, i) => ({ label: `Fruit ${i}`, value: `f${i}`, id: i }));
      const tick = async () => {
        await new Promise(resolve => setTimeout(resolve));
        fixture.detectChanges();
      };
      const spyOnViewport = () => {
        const viewport = component['viewportRef']!;
        Object.defineProperty(viewport.elementRef.nativeElement, 'clientHeight', { configurable: true, value: 256 });
        return vi.spyOn(viewport, 'scrollToOffset');
      };

      beforeEach(() => create({ options: MANY }));

      it('scrolls to the last option after opening with ArrowUp', async () => {
        press('ArrowUp');
        const scrollToOffset = spyOnViewport();
        expect(component['viewportRef']!.measureScrollOffset()).toBe(0);
        await tick();
        expect(scrollToOffset).toHaveBeenCalledWith(49 * 48 + 48 - 256);
      });

      it('scrolls only once the highlight leaves the visible rows', async () => {
        press('ArrowDown');
        await tick();
        const scrollToOffset = spyOnViewport();
        press('ArrowDown');
        press('ArrowDown');
        press('ArrowDown');
        press('ArrowDown');
        expect(activeId()).toBe(optionId(4));
        expect(scrollToOffset).not.toHaveBeenCalled();
        press('ArrowDown');
        expect(scrollToOffset).toHaveBeenCalledWith(5 * 48 + 48 - 256);
      });
    });
  });

  describe('checkbox rows', () => {
    const selectAllRow = () => document.querySelector<HTMLElement>('.smsc-select-all')!;
    const nativeCheckbox = (row: HTMLElement) => row.querySelector('input[type="checkbox"]') as HTMLInputElement;

    it('labels each option row and hides its checkbox from assistive tech and the tab order', async () => {
      await openAndRenderRows();
      const row = optionRows()[0];
      expect(row.getAttribute('aria-label')).toBe('Apple');
      expect(row.querySelector('mat-checkbox')!.getAttribute('aria-hidden')).toBe('true');
      expect(nativeCheckbox(row).getAttribute('tabindex')).toBe('-1');
    });

    it('gives each option row its position in the list', async () => {
      await openAndRenderRows();
      expect(optionRows()[0].getAttribute('aria-setsize')).toBe('3');
      expect(optionRows()[0].getAttribute('aria-posinset')).toBe('1');
    });

    it('labels the select-all row and hides its checkbox from assistive tech and the tab order', () => {
      create({ showSelectAll: true, selectAllText: 'All fruit' });
      open();
      expect(selectAllRow().getAttribute('aria-label')).toBe('All fruit');
      expect(selectAllRow().querySelector('mat-checkbox')!.getAttribute('aria-hidden')).toBe('true');
      expect(nativeCheckbox(selectAllRow()).getAttribute('tabindex')).toBe('-1');
    });

    describe('checkbox colour', () => {
      const tokens = [
        'selected-icon-color',
        'selected-hover-icon-color',
        'selected-focus-icon-color',
        'selected-hover-state-layer-color',
        'selected-focus-state-layer-color',
        'selected-pressed-state-layer-color',
      ].map(token => `--mat-checkbox-${token}`);
      // jsdom neither inherits custom properties nor substitutes var(), so this does both the way a browser would.
      const resolve = (el: Element | null, name: string): string => {
        for (let node = el; node; node = node.parentElement) {
          const value = getComputedStyle(node).getPropertyValue(name).trim();
          if (value) return substitute(node, value);
        }
        return '';
      };
      const substitute = (el: Element, value: string): string => {
        const reference = /^var\((--[\w-]+)(?:,\s*(.*))?\)$/.exec(value);
        if (!reference) return value;
        const [, name, fallback] = reference;
        return resolve(el, name) || (fallback ? substitute(el, fallback) : '');
      };
      const tokenValues = (checkbox: Element) =>
        tokens.map(token => resolve(checkbox.querySelector('.mdc-checkbox__background'), token));
      const checkboxes = () => [selectAllRow(), optionRows()[0]].map(row => row.querySelector('mat-checkbox')!);

      afterEach(() => document.documentElement.style.removeProperty('--smsc-checkbox-color'));

      it('colours ticked checkboxes with --smsc-checkbox-color when it is set', async () => {
        document.documentElement.style.setProperty('--smsc-checkbox-color', 'rgb(27, 74, 128)');
        create({ showSelectAll: true });
        await openAndRenderRows();
        for (const checkbox of checkboxes()) {
          expect(tokenValues(checkbox)).toEqual(tokens.map(() => 'rgb(27, 74, 128)'));
        }
      });

      // M2 themes set the tokens on the checkbox element itself (through its mat-primary class), not on an ancestor.
      it("keeps the theme's own checkbox colour when --smsc-checkbox-color is not set", async () => {
        create({ showSelectAll: true });
        await openAndRenderRows();
        for (const checkbox of checkboxes()) {
          expect(tokenValues(checkbox)).toEqual(tokens.map(() => ''));
          tokens.forEach(token => (checkbox as HTMLElement).style.setProperty(token, 'rgb(1, 2, 3)'));
          expect(tokenValues(checkbox)).toEqual(tokens.map(() => 'rgb(1, 2, 3)'));
        }
      });
    });

    it('makes the option checkbox ignore pointer input so clicks land on the row', async () => {
      await openAndRenderRows();
      const checkbox = optionRows()[0].querySelector('mat-checkbox')!;
      expect(getComputedStyle(checkbox).pointerEvents).toBe('none');
    });

    it('clicking an option row emits once', async () => {
      const emitted: unknown[][] = [];
      component.selectionChange.subscribe(v => emitted.push(v));
      await openAndRenderRows();
      optionRows()[0].click();
      expect(emitted).toEqual([['apple']]);
    });

    it('pressing the mouse on a row keeps focus in the input', async () => {
      await openAndRenderRows();
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      optionRows()[0].dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    });

    it('clicking the select-all row emits once', () => {
      create({ showSelectAll: true });
      const emitted: unknown[][] = [];
      component.selectionChange.subscribe(v => emitted.push(v));
      open();
      selectAllRow().click();
      expect(emitted).toEqual([['apple', 'banana', 'cherry']]);
    });
  });

  describe('scrolling ancestors', () => {
    let outer: HTMLDivElement;
    let inner: HTMLDivElement;

    beforeEach(() => {
      outer = document.createElement('div');
      outer.style.overflowY = 'auto';
      inner = document.createElement('div');
      inner.style.overflowX = 'auto';
      outer.appendChild(inner);
      document.body.appendChild(outer);
      inner.appendChild(fixture.nativeElement);
    });

    afterEach(() => outer.remove());

    it('closes the panel when the nearest scrolling container scrolls', () => {
      open();
      inner.dispatchEvent(new Event('scroll'));
      expect(component['isOpen']).toBe(false);
    });

    it('closes the panel when an outer scrolling container scrolls', () => {
      open();
      outer.dispatchEvent(new Event('scroll'));
      expect(component['isOpen']).toBe(false);
    });

    it('stops listening to container scroll after the panel closes', () => {
      open();
      component.close();
      component['isOpen'] = true;
      inner.dispatchEvent(new Event('scroll'));
      outer.dispatchEvent(new Event('scroll'));
      expect(component['isOpen']).toBe(true);
    });

    it('still closes the panel when a scrolling container scrolls with blockScroll off', () => {
      fixture.componentRef.setInput('blockScroll', false);
      fixture.detectChanges();
      open();
      outer.dispatchEvent(new Event('scroll'));
      expect(component['isOpen']).toBe(false);
    });
  });

  describe('interaction outside the open panel', () => {
    let elsewhere: HTMLDivElement;
    let scroller: HTMLDivElement;
    let outsideButton: HTMLButtonElement;
    let outsideHandler: Mock<() => void>;
    let outsideMousedown: Mock<() => void>;

    const wheel = (el: Element) => {
      const event = new WheelEvent('wheel', { bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const touchmove = (el: Element) => {
      const event = new Event('touchmove', { bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const pressAndClick = (el: Element) => {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };
    const list = () => document.querySelector<HTMLElement>('.smsc-options-list')!;

    beforeEach(() => {
      elsewhere = document.createElement('div');
      scroller = document.createElement('div');
      scroller.style.overflowY = 'auto';
      outsideButton = document.createElement('button');
      outsideHandler = vi.fn();
      outsideMousedown = vi.fn();
      outsideButton.addEventListener('click', outsideHandler);
      outsideButton.addEventListener('mousedown', outsideMousedown);
      elsewhere.append(scroller, outsideButton);
      document.body.appendChild(elsewhere);
    });

    afterEach(() => elsewhere.remove());

    it('blocks wheel and touch scrolling on an unrelated container elsewhere on the page', () => {
      open();
      expect(wheel(scroller)).toBe(true);
      expect(touchmove(scroller)).toBe(true);
    });

    it('blocks wheel scrolling on every scrolling container around the field', () => {
      const outer = document.createElement('div');
      outer.style.overflowY = 'auto';
      document.body.appendChild(outer);
      outer.appendChild(fixture.nativeElement);
      open();
      expect(wheel(outer)).toBe(true);
      outer.remove();
    });

    it('blocks wheel scrolling over the field itself, so the container behind it stays put', () => {
      open();
      expect(wheel(input())).toBe(true);
    });

    it('stays open and lets the click through when a press in the search box is released outside', () => {
      open();
      input().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      input().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      const release = new MouseEvent('click', { bubbles: true, cancelable: true });
      document.body.dispatchEvent(release);
      fixture.detectChanges();
      expect(component['isOpen']).toBe(true);
      expect(release.defaultPrevented).toBe(false);
    });

    it('closes on a right-click outside and lets it reach the page', () => {
      open();
      const init = { bubbles: true, cancelable: true, button: 2 };
      outsideButton.dispatchEvent(new PointerEvent('pointerdown', init));
      outsideButton.dispatchEvent(new MouseEvent('mousedown', init));
      outsideButton.dispatchEvent(new MouseEvent('contextmenu', init));
      fixture.detectChanges();
      expect(component['isOpen']).toBe(false);
      expect(outsideMousedown).toHaveBeenCalledTimes(1);
    });

    it('lets the option list scroll by wheel and touch', async () => {
      await openAndRenderRows();
      expect(wheel(list())).toBe(false);
      expect(touchmove(list())).toBe(false);
    });

    it('lets wheel scrolling through again after closing', () => {
      open();
      component.close();
      expect(wheel(scroller)).toBe(false);
    });

    it('closes on the first click outside without the click reaching what was clicked', () => {
      open();
      pressAndClick(outsideButton);
      expect(component['isOpen']).toBe(false);
      expect(outsideMousedown).not.toHaveBeenCalled();
      expect(outsideHandler).not.toHaveBeenCalled();
    });

    it('stays open until the click, so the whole press is swallowed', () => {
      open();
      outsideButton.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      outsideButton.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      expect(component['isOpen']).toBe(true);
    });

    it('lets the next click outside through once closed', () => {
      open();
      pressAndClick(outsideButton);
      pressAndClick(outsideButton);
      expect(outsideMousedown).toHaveBeenCalledTimes(1);
      expect(outsideHandler).toHaveBeenCalledTimes(1);
    });

    it('stays open and keeps the search when the search box is clicked', () => {
      open();
      type('ap');
      pressAndClick(input());
      expect(component['isOpen']).toBe(true);
      expect(input().value).toBe('ap');
    });

    it('still clears from the clear button while open', () => {
      component.writeValue(['apple']);
      open();
      pressAndClick(clearButton());
      expect(component['selectedValues'].size).toBe(0);
      expect(component['isOpen']).toBe(true);
    });

    it('lets clicks inside the panel through', async () => {
      await openAndRenderRows();
      pressAndClick(optionRows()[0]);
      expect(component['isOpen']).toBe(true);
      expect(component['isSelected'](OPTIONS[0])).toBe(true);
    });

    it('lets everything through again after destroy', () => {
      open();
      fixture.destroy();
      expect(wheel(scroller)).toBe(false);
      pressAndClick(outsideButton);
      expect(outsideHandler).toHaveBeenCalledTimes(1);
    });

    describe('with blockScroll off', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('blockScroll', false);
        fixture.detectChanges();
      });

      it('lets wheel scrolling through elsewhere on the page', () => {
        open();
        expect(wheel(scroller)).toBe(false);
        expect(touchmove(scroller)).toBe(false);
      });

      it('closes on a click outside and lets the click through', () => {
        open();
        pressAndClick(outsideButton);
        expect(component['isOpen']).toBe(false);
        expect(outsideMousedown).toHaveBeenCalledTimes(1);
        expect(outsideHandler).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('page scrolling', () => {
    it('blocks page scrolling while open by default, like a dialog', () => {
      open();
      expect(component['enabledScrollStrategy']).toBeInstanceOf(BlockScrollStrategy);
    });

    it('closes on page scroll instead of blocking it with blockScroll off', () => {
      fixture.componentRef.setInput('blockScroll', false);
      fixture.detectChanges();
      open();
      expect(component['enabledScrollStrategy']).toBeInstanceOf(CloseScrollStrategy);
    });

    it('closes the panel when the page scrolls with blockScroll off', async () => {
      fixture.componentRef.setInput('blockScroll', false);
      fixture.detectChanges();
      open();
      // The CDK's ScrollDispatcher listens on document; the close strategy subscribes without an audit delay.
      document.dispatchEvent(new Event('scroll'));
      await new Promise(resolve => setTimeout(resolve, 25));
      expect(component['isOpen']).toBe(false);
    });

    it('stays open when the page scrolls with blockScroll on', async () => {
      open();
      document.dispatchEvent(new Event('scroll'));
      await new Promise(resolve => setTimeout(resolve, 25));
      expect(component['isOpen']).toBe(true);
    });

    it('treats a bare blockScroll attribute as on', () => {
      fixture.componentRef.setInput('blockScroll', '');
      fixture.detectChanges();
      open();
      expect(component['enabledScrollStrategy']).toBeInstanceOf(BlockScrollStrategy);
    });

    it('picks up a blockScroll change the next time it opens', () => {
      open();
      component.close();
      fixture.componentRef.setInput('blockScroll', false);
      fixture.detectChanges();
      open();
      expect(component['enabledScrollStrategy']).toBeInstanceOf(CloseScrollStrategy);
    });

    describe('on a page taller than the viewport', () => {
      const root = document.documentElement;
      const scrollBlocked = () => root.classList.contains('cdk-global-scrollblock');

      // jsdom has no layout, so the page is made taller than the viewport by hand for the CDK's check.
      beforeEach(() => {
        vi.spyOn(TestBed.inject(ViewportRuler), 'getViewportSize').mockReturnValue({
          width: 1024,
          height: 768,
        });
        Object.defineProperty(root, 'scrollHeight', { configurable: true, value: 5000 });
        vi.spyOn(window, 'scroll').mockImplementation(() => {});
      });

      afterEach(() => {
        delete (root as unknown as Record<string, unknown>)['scrollHeight'];
        root.classList.remove('cdk-global-scrollblock');
      });

      it('blocks the page while open and releases it on close', () => {
        open();
        expect(scrollBlocked()).toBe(true);
        component.close();
        fixture.detectChanges();
        expect(scrollBlocked()).toBe(false);
      });

      it('leaves the page scrollable after reopening with blockScroll turned off', () => {
        open();
        expect(scrollBlocked()).toBe(true);
        component.close();
        fixture.detectChanges();
        fixture.componentRef.setInput('blockScroll', false);
        fixture.detectChanges();
        open();
        expect(scrollBlocked()).toBe(false);
      });
    });
  });

  describe('option list', () => {
    it('does not chain scrolling past its ends to the page', async () => {
      await openAndRenderRows();
      const viewport = document.querySelector<HTMLElement>('cdk-virtual-scroll-viewport')!;
      expect(getComputedStyle(viewport).overscrollBehavior).toBe('contain');
    });
  });

  describe('with ResizeObserver', () => {
    type FakeObserver = { callback: ResizeObserverCallback; disconnect: ReturnType<typeof vi.fn> };
    let observers: Map<Element, FakeObserver>;

    const observerFor = (selector: string): FakeObserver => {
      const entry = [...observers].find(([el]) => el.matches(selector));
      if (!entry) throw new Error(`no ResizeObserver on ${selector}`);
      return entry[1];
    };
    const fire = (selector: string, width = 0) =>
      observerFor(selector).callback([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver);
    const overlayPane = () => document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
    const viewportEl = () => document.querySelector<HTMLElement>('cdk-virtual-scroll-viewport')!;

    beforeEach(() => {
      observers = new Map();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          disconnect = vi.fn();
          unobserve() {}
          constructor(private callback: ResizeObserverCallback) {}
          observe(el: Element) {
            observers.set(el, { callback: this.callback, disconnect: this.disconnect });
          }
        },
      );
      create();
    });

    afterEach(() => vi.unstubAllGlobals());

    describe('trigger resize', () => {
      it('resizes the open panel to the new trigger width', () => {
        open();
        fire('.smsc-wrapper', 420);
        expect(overlayPane().style.width).toBe('420px');
      });

      it('ignores resizes while the panel is closed', () => {
        const detectSpy = vi.spyOn(component['cdr'], 'detectChanges');
        fire('.smsc-wrapper', 420);
        expect(detectSpy).not.toHaveBeenCalled();
      });

      it('ignores zero-width resizes', () => {
        open();
        fire('.smsc-wrapper', 420);
        fire('.smsc-wrapper', 0);
        expect(component['overlayWidth']).toBe(420);
      });

      it('disconnects the observer on destroy', () => {
        const observer = observerFor('.smsc-wrapper');
        fixture.destroy();
        expect(observer.disconnect).toHaveBeenCalled();
      });
    });

    describe('horizontal scrollbar in the option list', () => {
      const showScrollbar = (height: number) => {
        Object.defineProperty(viewportEl(), 'offsetHeight', { configurable: true, value: 3 * 48 + height });
        Object.defineProperty(viewportEl(), 'clientHeight', { configurable: true, value: 3 * 48 });
        fire('.cdk-virtual-scroll-content-wrapper');
      };

      it('grows the list by the scrollbar height so the last option stays visible', () => {
        open();
        showScrollbar(15);
        expect(component['listHeight']).toBe(3 * 48 + 15);
        expect(viewportEl().style.height).toBe(`${3 * 48 + 15}px`);
      });

      it('shrinks back when the scrollbar goes away', () => {
        open();
        showScrollbar(15);
        showScrollbar(0);
        expect(component['listHeight']).toBe(3 * 48);
      });

      it('disconnects the list observer when the panel closes', () => {
        open();
        const observer = observerFor('.cdk-virtual-scroll-content-wrapper');
        component.close();
        fixture.detectChanges();
        expect(observer.disconnect).toHaveBeenCalled();
      });
    });
  });

  describe('searchChange', () => {
    let emitted: string[];

    const listen = () => {
      emitted = [];
      component.searchChange.subscribe(term => emitted.push(term));
    };

    beforeEach(() => {
      vi.useFakeTimers();
      listen();
    });

    afterEach(() => vi.useRealTimers());

    it('emits the search text after the debounce', () => {
      type('ap');
      vi.advanceTimersByTime(299);
      expect(emitted).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(emitted).toEqual(['ap']);
    });

    it('emits only the last text typed within the debounce', () => {
      type('a');
      vi.advanceTimersByTime(100);
      type('ap');
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap']);
    });

    it('does not repeat the same text', () => {
      type('ap');
      vi.advanceTimersByTime(300);
      type('a');
      vi.advanceTimersByTime(100);
      type('ap');
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap']);
    });

    it('emits empty text when the panel closes after a search', () => {
      type('ap');
      vi.advanceTimersByTime(300);
      component.close();
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap', '']);
    });

    it('emits empty text on clear after a search', () => {
      type('ap');
      vi.advanceTimersByTime(300);
      component.clear();
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap', '']);
    });

    it('does not emit when opening and closing without searching', () => {
      open();
      component.close();
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual([]);
    });

    it('uses searchDebounce', () => {
      create({ searchDebounce: 50 });
      listen();
      type('ap');
      vi.advanceTimersByTime(50);
      expect(emitted).toEqual(['ap']);
    });

    it('emits empty text when the user clears the search', () => {
      type('ap');
      vi.advanceTimersByTime(300);
      type('');
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap', '']);
    });

    it('re-syncs the consumer to empty text at once on reset', () => {
      type('ap');
      vi.advanceTimersByTime(300);
      component.reset();
      expect(emitted).toEqual(['ap', '']);
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap', '']);
    });

    it('emits the empty text a close queued when reset comes within the debounce', () => {
      type('ap');
      vi.advanceTimersByTime(300);
      component.close();
      vi.advanceTimersByTime(100);
      component.reset();
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual(['ap', '']);
    });

    it('sends the reset empty text only once everything is reset, so a handler can write a value', () => {
      open();
      type('ap');
      vi.advanceTimersByTime(300);
      let openInHandler: boolean | undefined;
      component.searchChange.subscribe(term => {
        if (term !== '') return;
        openInHandler = component['isOpen'];
        component.writeValue(['apple']);
      });
      component.reset();
      fixture.detectChanges();
      expect(openInHandler).toBe(false);
      expect(input().value).toBe('Apple');
    });

    it('does not mark the control touched when a reset handler closes the field', () => {
      const onTouched = vi.fn();
      component.registerOnTouched(onTouched);
      open();
      type('ap');
      vi.advanceTimersByTime(300);
      component.searchChange.subscribe(() => component.close());
      component.reset();
      expect(onTouched).not.toHaveBeenCalled();
    });

    it('emits nothing on reset when nothing was searched', () => {
      open();
      component.reset();
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual([]);
    });

    it('drops a pending emission on reset', () => {
      type('ap');
      component.reset();
      vi.advanceTimersByTime(300);
      expect(emitted).toEqual([]);
    });

    it('falls back to the default debounce for an invalid searchDebounce', () => {
      create({ searchDebounce: '' });
      listen();
      type('ap');
      vi.advanceTimersByTime(299);
      expect(emitted).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(emitted).toEqual(['ap']);
    });

    it('drops a pending emission on destroy', () => {
      const emit = vi.spyOn(component.searchChange, 'emit');
      type('ap');
      fixture.destroy();
      vi.advanceTimersByTime(300);
      expect(emit).not.toHaveBeenCalled();
      expect(emitted).toEqual([]);
    });
  });

  describe('selectedOptionsChange', () => {
    let emitted: Fruit[][];

    beforeEach(() => {
      emitted = [];
      component.selectedOptionsChange.subscribe(options => emitted.push(options));
    });

    it('emits the selected option objects in options order', () => {
      component['toggleOption'](OPTIONS[1], true);
      component['toggleOption'](OPTIONS[0], true);
      expect(emitted).toEqual([[OPTIONS[1]], [OPTIONS[0], OPTIONS[1]]]);
    });

    it('emits every filtered option on select all', () => {
      create({ showSelectAll: true });
      emitted = [];
      component.selectedOptionsChange.subscribe(options => emitted.push(options));
      open();
      type('a');
      document.querySelector<HTMLElement>('.smsc-select-all')!.click();
      expect(emitted).toEqual([[OPTIONS[0], OPTIONS[1]]]);
    });

    it('does not emit on writeValue or reset', () => {
      component.writeValue(['apple']);
      component.reset();
      expect(emitted).toEqual([]);
    });

    it('leaves out selected values that match no option', () => {
      component.writeValue(['durian']);
      component['toggleOption'](OPTIONS[0], true);
      expect(emitted).toEqual([[OPTIONS[0]]]);
    });
  });
});

describe('form integration', () => {
  const field = (fixture: ComponentFixture<unknown>) =>
    fixture.nativeElement.querySelector('mat-form-field') as HTMLElement;
  const errorEl = (fixture: ComponentFixture<unknown>) =>
    fixture.nativeElement.querySelector('mat-error') as HTMLElement | null;
  const searchBox = (fixture: ComponentFixture<unknown>) =>
    fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const inner = (fixture: ComponentFixture<unknown>) =>
    fixture.debugElement.query(By.directive(SearchableMultiSelectComponent))
      .componentInstance as SearchableMultiSelectComponent<Fruit, unknown>;
  const isInvalid = (fixture: ComponentFixture<unknown>) =>
    field(fixture).classList.contains('mat-form-field-invalid');

  describe('reactive formControl', () => {
    let fixture: ComponentFixture<ReactiveHost>;
    let host: ReactiveHost;

    beforeEach(() => {
      fixture = TestBed.createComponent(ReactiveHost);
      host = fixture.componentInstance;
      fixture.detectChanges();
    });

    const refreshHostAfterOutsideChange = () => {
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
    };

    it('shows a value written by the control', () => {
      host.ctrl.setValue(['apple']);
      fixture.detectChanges();
      expect(searchBox(fixture).value).toBe('Apple');
    });

    it('writes a selection back to the control', () => {
      inner(fixture)['toggleOption'](OPTIONS[0], true);
      expect(host.ctrl.value).toEqual(['apple']);
    });

    it('shows the required marker for Validators.required', () => {
      expect(field(fixture).querySelector('.mat-mdc-form-field-required-marker')).not.toBeNull();
    });

    it('shows no error before the control is touched', () => {
      expect(isInvalid(fixture)).toBe(false);
      expect(errorEl(fixture)).toBeNull();
    });

    it('shows the error once the control is touched from outside', () => {
      host.ctrl.markAsTouched();
      fixture.detectChanges();
      expect(isInvalid(fixture)).toBe(true);
      expect(errorEl(fixture)!.textContent!.trim()).toBe('Pick at least one');
    });

    it('drops the error once an option is selected', () => {
      host.ctrl.markAsTouched();
      fixture.detectChanges();
      inner(fixture)['toggleOption'](OPTIONS[0], true);
      fixture.detectChanges();
      expect(isInvalid(fixture)).toBe(false);
      expect(errorEl(fixture)).toBeNull();
    });

    it('never makes the search box itself invalid', () => {
      host.ctrl.setValue(['apple']);
      host.ctrl.markAsTouched();
      fixture.detectChanges();
      const box = searchBox(fixture);
      box.value = 'zz';
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      box.value = '';
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(inner(fixture)['searchCtrl'].valid).toBe(true);
      expect(isInvalid(fixture)).toBe(false);
    });

    it('closes without marking the control touched when disabled while open', () => {
      inner(fixture).open();
      fixture.detectChanges();
      host.ctrl.disable();
      fixture.detectChanges();
      expect(inner(fixture)['isOpen']).toBe(false);
      expect(host.ctrl.touched).toBe(false);
    });

    it('shows or hides the required marker when Validators.required is added or removed', () => {
      const marker = () => field(fixture).querySelector('.mat-mdc-form-field-required-marker');
      host.ctrl.removeValidators(Validators.required);
      host.ctrl.updateValueAndValidity();
      fixture.detectChanges();
      expect(marker()).toBeNull();
      host.ctrl.addValidators(Validators.required);
      host.ctrl.updateValueAndValidity();
      fixture.detectChanges();
      expect(marker()).not.toBeNull();
    });

    it('updates the error message when the validators change', () => {
      host.ctrl.markAsTouched();
      fixture.detectChanges();
      expect(errorEl(fixture)!.textContent!.trim()).toBe('Pick at least one');
      host.ctrl.setValidators(atLeastTwo);
      host.ctrl.updateValueAndValidity();
      refreshHostAfterOutsideChange();
      expect(errorEl(fixture)!.textContent!.trim()).toBe('Pick two');
    });

    it('updates the error message when only the errors change', () => {
      host.ctrl.markAsTouched();
      fixture.detectChanges();
      host.ctrl.setErrors({ atLeastTwo: true });
      refreshHostAfterOutsideChange();
      expect(errorEl(fixture)!.textContent!.trim()).toBe('Pick two');
    });

    it('marks the field invalid without a mat-error when errorText returns empty text', () => {
      host.ctrl.markAsTouched();
      host.ctrl.setErrors({ other: true });
      fixture.detectChanges();
      expect(isInvalid(fixture)).toBe(true);
      expect(errorEl(fixture)).toBeNull();
    });

    it('emits typed option objects to a template handler', () => {
      inner(fixture)['toggleOption'](OPTIONS[1], true);
      expect(host.picked).toEqual([OPTIONS[1]]);
    });
  });

  it('shows the error when a form group is submitted untouched', () => {
    const fixture = TestBed.createComponent(FormGroupHost);
    fixture.detectChanges();
    expect(isInvalid(fixture)).toBe(false);
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.componentInstance.form.controls.fruit.touched).toBe(false);
    expect(isInvalid(fixture)).toBe(true);
    expect(errorEl(fixture)!.textContent!.trim()).toBe('Pick at least one');
  });

  it('works with ngModel', async () => {
    const fixture = TestBed.createComponent(NgModelHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(searchBox(fixture).value).toBe('Banana');
    inner(fixture)['toggleOption'](OPTIONS[0], true);
    expect(fixture.componentInstance.value).toEqual(['banana', 'apple']);
  });

  it('honours an app-provided ErrorStateMatcher', () => {
    const fixture = TestBed.createComponent(DirtyMatcherHost);
    fixture.detectChanges();
    fixture.componentInstance.ctrl.markAsTouched();
    fixture.detectChanges();
    expect(isInvalid(fixture)).toBe(false);
    inner(fixture)['toggleOption'](OPTIONS[0], true);
    fixture.detectChanges();
    expect(isInvalid(fixture)).toBe(true);
    expect(errorEl(fixture)!.textContent!.trim()).toBe('Pick two');
  });

  describe('required input', () => {
    const marker = (fixture: ComponentFixture<unknown>) =>
      field(fixture).querySelector('.mat-mdc-form-field-required-marker');

    it('shows the required marker for a template-driven required attribute', async () => {
      const fixture = TestBed.createComponent(RequiredNgModelHost);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(marker(fixture)).not.toBeNull();
    });

    it('shows the required marker when Validators.required is hidden inside compose', () => {
      const fixture = TestBed.createComponent(ComposedRequiredHost);
      fixture.detectChanges();
      expect(marker(fixture)).not.toBeNull();
    });
  });
});

describe('without a forms directive', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ErrorStateMatcher,
          useValue: {
            isErrorState: (control: AbstractControl | null) => {
              if (!control) throw new Error('no control');
              return false;
            },
          },
        },
      ],
    });
  });

  it('never asks the error state matcher about a missing control', () => {
    const fixture = TestBed.createComponent(SearchableMultiSelectComponent<Fruit, unknown>);
    fixture.componentRef.setInput('options', OPTIONS);
    expect(() => {
      fixture.detectChanges();
      fixture.componentInstance.open();
      fixture.detectChanges();
      fixture.componentInstance.close();
      fixture.detectChanges();
    }).not.toThrow();
  });
});
