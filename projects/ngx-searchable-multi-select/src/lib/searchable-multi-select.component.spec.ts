import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { SearchableMultiSelectComponent } from './searchable-multi-select.component';
import { SelectOption } from './select-option';

const OPTIONS: SelectOption[] = [
  { Name: 'Apple', Id: 1 },
  { Name: 'Banana', Id: 2 },
  { Name: 'Cherry', Id: 3 },
];

describe('SearchableMultiSelectComponent', () => {
  let component: SearchableMultiSelectComponent;
  let fixture: ComponentFixture<SearchableMultiSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchableMultiSelectComponent, NoopAnimationsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchableMultiSelectComponent);
    component = fixture.componentInstance;
    component.options = OPTIONS;
    fixture.detectChanges();
  });

  describe('toggleOption', () => {
    it('adds value when checked', () => {
      component.toggleOption(OPTIONS[0], true);
      expect(component.selectedValues.has('Apple')).toBe(true);
    });

    it('removes value when unchecked', () => {
      component.toggleOption(OPTIONS[0], true);
      component.toggleOption(OPTIONS[0], false);
      expect(component.selectedValues.has('Apple')).toBe(false);
    });
  });

  describe('writeValue', () => {
    it('sets selectedValues from array', () => {
      component.writeValue(['Apple', 'Cherry']);
      expect(component.selectedValues.size).toBe(2);
      expect(component.selectedValues.has('Apple')).toBe(true);
      expect(component.selectedValues.has('Cherry')).toBe(true);
    });

    it('handles null gracefully', () => {
      component.writeValue(null as unknown as string[]);
      expect(component.selectedValues.size).toBe(0);
    });

    it('shows single item display name in searchCtrl', () => {
      component.writeValue(['Apple']);
      expect(component.searchCtrl.value).toBe('Apple');
    });

    it('shows N selected for multiple items in searchCtrl', () => {
      component.writeValue(['Apple', 'Banana']);
      expect(component.searchCtrl.value).toBe('2 selected');
    });

    it('shows empty string when no items selected', () => {
      component.writeValue([]);
      expect(component.searchCtrl.value).toBe('');
    });
  });

  describe('emitChange', () => {
    it('calls onChange with current selection', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component.toggleOption(OPTIONS[0], true);
      expect(onChange).toHaveBeenCalledWith(['Apple']);
    });

    it('emits selectionChange output', () => {
      const emitted: string[][] = [];
      component.selectionChange.subscribe(v => emitted.push(v));
      component.toggleOption(OPTIONS[0], true);
      expect(emitted).toEqual([['Apple']]);
    });
  });

  describe('setDisabledState', () => {
    it('disables searchCtrl when true', () => {
      component.setDisabledState(true);
      expect(component.searchCtrl.disabled).toBe(true);
    });

    it('enables searchCtrl when false', () => {
      component.setDisabledState(true);
      component.setDisabledState(false);
      expect(component.searchCtrl.disabled).toBe(false);
    });
  });

  describe('filteredOptions', () => {
    it('returns all panel options when query is empty', () => {
      component.openPanel();
      expect(component.filteredOptions.length).toBe(OPTIONS.length);
    });

    it('filters options by search query case-insensitively', () => {
      component['activeSearchQuery'] = 'app';
      expect(component.filteredOptions.length).toBe(1);
      expect(component.filteredOptions[0]['Name']).toBe('Apple');
    });

    it('returns empty array when no options match', () => {
      component['activeSearchQuery'] = 'xyz';
      expect(component.filteredOptions.length).toBe(0);
    });
  });

  describe('openPanel / closePanel', () => {
    it('sets isOpen to true on openPanel', () => {
      component.openPanel();
      expect(component.isOpen).toBe(true);
    });

    it('sets isOpen to false on closePanel', () => {
      component.openPanel();
      component.closePanel();
      expect(component.isOpen).toBe(false);
    });

    it('clears activeSearchQuery on openPanel by default', () => {
      component['activeSearchQuery'] = 'test';
      component.openPanel();
      expect(component['activeSearchQuery']).toBe('');
    });

    it('restores selectionSummary to searchCtrl on closePanel', () => {
      component.writeValue(['Apple']);
      component.openPanel();
      component.searchCtrl.setValue('something');
      component.closePanel();
      expect(component.searchCtrl.value).toBe('Apple');
    });
  });

  describe('clear', () => {
    it('clears all selected values', () => {
      component.writeValue(['Apple', 'Banana']);
      component.clear(new Event('click'));
      expect(component.selectedValues.size).toBe(0);
    });

    it('emits empty array on clear', () => {
      const onChange = vi.fn();
      component.registerOnChange(onChange);
      component.writeValue(['Apple']);
      component.clear(new Event('click'));
      expect(onChange).toHaveBeenLastCalledWith([]);
    });

    it('resets searchCtrl to empty string', () => {
      component.writeValue(['Apple']);
      component.clear(new Event('click'));
      expect(component.searchCtrl.value).toBe('');
    });
  });

  describe('buildPanelOptions (via openPanel)', () => {
    it('places selected items before unselected on open', () => {
      component.writeValue(['Cherry']);
      component.openPanel();
      expect(component.filteredOptions[0]['Name']).toBe('Cherry');
    });
  });

  describe('isSelected', () => {
    it('returns true for a selected option', () => {
      component.toggleOption(OPTIONS[0], true);
      expect(component.isSelected(OPTIONS[0])).toBe(true);
    });

    it('returns false for an unselected option', () => {
      expect(component.isSelected(OPTIONS[0])).toBe(false);
    });
  });

  describe('selectedCount', () => {
    it('returns 0 when nothing is selected', () => {
      expect(component.selectedCount).toBe(0);
    });

    it('returns the correct count', () => {
      component.writeValue(['Apple', 'Banana']);
      expect(component.selectedCount).toBe(2);
    });
  });
});
