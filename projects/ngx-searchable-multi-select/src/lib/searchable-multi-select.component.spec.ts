import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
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
      component.openPanel();
      inner.dispatchEvent(new Event('scroll'));
      expect(component.isOpen).toBe(false);
    });

    it('closes the panel when an outer scrolling container scrolls', () => {
      component.openPanel();
      outer.dispatchEvent(new Event('scroll'));
      expect(component.isOpen).toBe(false);
    });

    it('stops listening to container scroll after the panel closes', () => {
      component.openPanel();
      component.closePanel();
      component.isOpen = true;
      inner.dispatchEvent(new Event('scroll'));
      outer.dispatchEvent(new Event('scroll'));
      expect(component.isOpen).toBe(true);
    });
  });

  describe('ResizeObserver unavailable', () => {
    beforeEach(() => vi.stubGlobal('ResizeObserver', undefined));
    afterEach(() => vi.unstubAllGlobals());

    it('creates and opens without throwing', () => {
      const f = TestBed.createComponent(SearchableMultiSelectComponent);
      f.componentInstance.options = OPTIONS;
      expect(() => {
        f.detectChanges();
        f.componentInstance.openPanel();
      }).not.toThrow();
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
      fixture = TestBed.createComponent(SearchableMultiSelectComponent);
      component = fixture.componentInstance;
      component.options = OPTIONS;
      fixture.detectChanges();
    });

    afterEach(() => vi.unstubAllGlobals());

    describe('trigger resize', () => {
      it('resizes the open panel to the new trigger width', () => {
        component.openPanel();
        fire('.smsc-wrapper', 420);
        expect(overlayPane().style.width).toBe('420px');
      });

      it('ignores resizes while the panel is closed', () => {
        const detectSpy = vi.spyOn(component['cdr'], 'detectChanges');
        fire('.smsc-wrapper', 420);
        expect(detectSpy).not.toHaveBeenCalled();
      });

      it('ignores zero-width resizes', () => {
        component.openPanel();
        fire('.smsc-wrapper', 420);
        fire('.smsc-wrapper', 0);
        expect(component.overlayWidth).toBe(420);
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
        component.openPanel();
        showScrollbar(15);
        expect(component.listHeight).toBe(3 * 48 + 15);
        expect(viewportEl().style.height).toBe(`${3 * 48 + 15}px`);
      });

      it('shrinks back when the scrollbar goes away', () => {
        component.openPanel();
        showScrollbar(15);
        showScrollbar(0);
        expect(component.listHeight).toBe(3 * 48);
      });

      it('disconnects the list observer when the panel closes', () => {
        component.openPanel();
        const observer = observerFor('.cdk-virtual-scroll-content-wrapper');
        component.closePanel();
        fixture.detectChanges();
        expect(observer.disconnect).toHaveBeenCalled();
      });
    });
  });
});
