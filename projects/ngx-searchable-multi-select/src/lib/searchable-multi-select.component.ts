import {
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  DOCUMENT,
  Component,
  DoCheck,
  ElementRef,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  ControlValueAccessor,
  FormControl,
  FormGroupDirective,
  NgControl,
  NgForm,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  CdkConnectedOverlay,
  ConnectedPosition,
  Overlay,
  OverlayModule,
  ScrollStrategy,
} from '@angular/cdk/overlay';
import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldAppearance, MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ContainerScrollWatcher } from './container-scroll-watcher';
import { observeSize } from './observe-size';
import { OutsideInteractionBlocker } from './outside-interaction-blocker';
import { NavigationKey, isNavigationKey, nextActiveIndex } from './option-navigation';
import { OptionOverflow, SelectOption } from './select-option';

const ROW_HEIGHT = 48;
const MAX_LIST_HEIGHT = 256;
const DEFAULT_PANEL_WIDTH = 260;

@Component({
  selector: 'ngx-searchable-multi-select',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    OverlayModule,
    ScrollingModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
  ],
  templateUrl: './searchable-multi-select.component.html',
  styleUrl: './searchable-multi-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchableMultiSelectComponent<TOption extends object = SelectOption, TValue = unknown>
  implements ControlValueAccessor, DoCheck, AfterViewInit, AfterViewChecked, OnDestroy
{
  readonly options = input<readonly TOption[]>([]);
  readonly labelKey = input('label');
  readonly valueKey = input('value');
  readonly label = input('');
  readonly ariaLabel = input('');
  readonly fieldClass = input('');
  readonly placeholder = input('Search...');
  readonly tooltip = input('');
  readonly noResultsText = input('No results found');
  readonly selectedText = input<(count: number) => string>(count => `${count} selected`);
  readonly clearLabel = input('Clear selection');
  readonly showSelectAll = input(false, { transform: booleanAttribute });
  readonly selectAllText = input('Select all');
  readonly optionOverflow = input<OptionOverflow>('ellipsis');
  readonly blockScroll = input(true, { transform: booleanAttribute });
  readonly appearance = input<MatFormFieldAppearance>('outline');
  readonly searchDebounce = input(300, { transform: (value: unknown) => numberAttribute(value, 300) });
  readonly errorText = input<((errors: ValidationErrors) => string) | null>(null);
  readonly required = input(false, { transform: booleanAttribute });

  readonly selectionChange = output<TValue[]>();
  readonly selectedOptionsChange = output<TOption[]>();
  readonly searchChange = output<string>();

  @ViewChild('triggerOrigin', { read: ElementRef }) private triggerElRef?: ElementRef<HTMLElement>;
  @ViewChild('searchInput') private searchInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild(MatInput, { static: true }) private matInput?: MatInput;
  @ViewChild(CdkConnectedOverlay, { static: true }) private connectedOverlay?: CdkConnectedOverlay;
  @ViewChild(CdkVirtualScrollViewport) private set viewport(viewport: CdkVirtualScrollViewport | undefined) {
    this.viewportRef = viewport;
    this.lastMeasuredListHeight = null;
    this.watchListWidth(viewport?.elementRef.nativeElement);
  }
  @ViewChild('panel') private set panel(panel: ElementRef<HTMLElement> | undefined) {
    this.watchRowHover(panel?.nativeElement);
  }

  protected readonly ngControl = inject(NgControl, { self: true, optional: true });
  protected readonly outerErrorStateMatcher: ErrorStateMatcher = {
    isErrorState: () => this.hasOuterError(),
  };
  protected readonly uid = `smsc-${Math.random().toString(36).slice(2, 9)}`;
  protected readonly rowHeight = ROW_HEIGHT;
  // The CDK reads the bound strategy only when it creates the overlay (first open),
  // so this one chooses block or close each time the overlay enables it.
  protected readonly scrollStrategy: ScrollStrategy = {
    attach: overlayRef => {
      this.blockScrollStrategy.attach(overlayRef);
      this.closeScrollStrategy.attach(overlayRef);
    },
    enable: () => {
      this.enabledScrollStrategy = this.blockScroll() ? this.blockScrollStrategy : this.closeScrollStrategy;
      this.enabledScrollStrategy.enable();
    },
    disable: () => {
      this.enabledScrollStrategy?.disable();
      this.enabledScrollStrategy = null;
    },
    detach: () => {
      this.blockScrollStrategy.detach?.();
      this.closeScrollStrategy.detach?.();
    },
  };
  protected readonly searchCtrl = new FormControl('', { nonNullable: true });
  protected readonly overlayPositions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  ];
  protected readonly trackByValue = (_: number, option: TOption) => this.valueOf(option);
  protected readonly filteredOptions = computed(() => {
    const options = this.options();
    const query = this.searchQuery().toLowerCase();
    if (query) return options.filter(option => this.labelOf(option).toLowerCase().includes(query));
    const selectedAtOpen = this.selectedAtOpen();
    const wasSelected = (option: TOption) => selectedAtOpen.has(this.valueOf(option));
    return [...options.filter(wasSelected), ...options.filter(option => !wasSelected(option))];
  });
  protected isOpen = false;
  protected disabled = false;
  protected overlayWidth = DEFAULT_PANEL_WIDTH;
  protected activeIndex: number | null = null;
  protected onTouched: () => void = () => {};

  private selectedValues = new Set<TValue>();
  private viewportRef: CdkVirtualScrollViewport | undefined;
  private lastMeasuredListHeight: number | null = null;
  private readonly searchQuery = signal('');
  private lastEmittedSearch = '';
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly selectedAtOpen = signal<ReadonlySet<TValue>>(new Set());
  private readonly platformId = inject(PLATFORM_ID);
  private readonly defaultErrorStateMatcher = inject(ErrorStateMatcher);
  private readonly parentForm = inject(NgForm, { optional: true });
  private readonly parentFormGroup = inject(FormGroupDirective, { optional: true });
  private lastErrorState = false;
  private lastRequired = false;
  private lastErrors: ValidationErrors | null = null;
  private horizontalScrollbarHeight = 0;
  private readonly scrollWatcher = new ContainerScrollWatcher();
  private readonly ngZone = inject(NgZone);
  private readonly outsideBlocker = new OutsideInteractionBlocker(inject(DOCUMENT), this.ngZone);
  private readonly blockScrollStrategy: ScrollStrategy;
  private readonly closeScrollStrategy: ScrollStrategy;
  private enabledScrollStrategy: ScrollStrategy | null = null;
  private stopTriggerResize: () => void = () => {};
  private stopListResize: () => void = () => {};
  private stopRowHover: () => void = () => {};
  private readonly onPanelMousemove = (event: MouseEvent) => {
    const row = event.target instanceof Element ? event.target.closest('[data-smsc-row]') : null;
    if (!row) return;
    const index = Number(row.getAttribute('data-smsc-row'));
    if (index === this.activeIndex) return;
    this.ngZone.run(() => {
      this.activeIndex = index;
      this.cdr.markForCheck();
    });
  };
  private onChange: (value: TValue[]) => void = () => {};

  constructor(private cdr: ChangeDetectorRef, overlay: Overlay) {
    this.blockScrollStrategy = overlay.scrollStrategies.block();
    this.closeScrollStrategy = overlay.scrollStrategies.close();
    if (this.ngControl) this.ngControl.valueAccessor = this;
    effect(() => {
      this.options();
      this.labelKey();
      this.valueKey();
      this.selectedText();
      untracked(() => {
        if (!this.isOpen) this.searchCtrl.setValue(this.selectionSummary(), { emitEvent: false });
      });
    });
  }

  // The outer control's touched and submitted state changes without touching this OnPush view.
  ngDoCheck(): void {
    const errorState = this.hasOuterError();
    const required = this.isRequired;
    const errors = this.ngControl?.control?.errors ?? null;
    if (errorState === this.lastErrorState && required === this.lastRequired && errors === this.lastErrors) return;
    this.lastErrorState = errorState;
    this.lastRequired = required;
    this.lastErrors = errors;
    if (this.matInput) {
      this.matInput.required = required;
      this.matInput.stateChanges.next();
    }
    this.cdr.markForCheck();
  }

  ngAfterViewInit(): void {
    if (!this.triggerElRef) return;
    // ResizeObserver callbacks run outside the zone, so update the open panel directly instead of ticking the whole app.
    this.stopTriggerResize = observeSize(this.triggerElRef.nativeElement, entry => {
      const width = entry.contentRect.width;
      if (!this.isOpen || !(width > 0) || width === this.overlayWidth) return;
      this.overlayWidth = width;
      this.cdr.detectChanges();
    });
  }

  // The CDK viewport measures itself only on init and window resize, but listHeight follows the result count.
  ngAfterViewChecked(): void {
    if (!this.isOpen || !this.viewportRef || this.listHeight === this.lastMeasuredListHeight) return;
    this.lastMeasuredListHeight = this.listHeight;
    this.viewportRef.checkViewportSize();
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
    this.scrollWatcher.stop();
    this.outsideBlocker.stop();
    this.stopTriggerResize();
    this.stopListResize();
    this.stopRowHover();
  }

  open(): void {
    this.openPanel(true);
  }

  close(): void {
    this.closePanel(true);
  }

  clear(): void {
    this.selectedValues.clear();
    this.searchQuery.set('');
    this.queueSearchChange('');
    this.searchCtrl.setValue('', { emitEvent: false });
    this.emitChange();
  }

  reset(): void {
    this.scrollWatcher.stop();
    this.outsideBlocker.stop();
    this.selectedValues.clear();
    this.searchQuery.set('');
    clearTimeout(this.searchTimer);
    this.searchCtrl.setValue('', { emitEvent: false });
    this.isOpen = false;
    this.activeIndex = null;
    this.cdr.markForCheck();
    if (this.lastEmittedSearch !== '') {
      this.lastEmittedSearch = '';
      this.searchChange.emit('');
    }
  }

  writeValue(value: readonly TValue[] | null | undefined): void {
    this.selectedValues = new Set(value ?? []);
    if (!this.isOpen) this.searchCtrl.setValue(this.selectionSummary(), { emitEvent: false });
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: TValue[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (isDisabled) {
      this.closePanel(false);
      this.searchCtrl.disable({ emitEvent: false });
    } else {
      this.searchCtrl.enable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  protected get errorMessage(): string {
    const errors = this.ngControl?.control?.errors;
    const format = this.errorText();
    return errors && format && this.hasOuterError() ? format(errors) : '';
  }

  protected get listHeight(): number {
    return Math.min(this.filteredOptions().length * ROW_HEIGHT, MAX_LIST_HEIGHT) + this.horizontalScrollbarHeight;
  }

  protected get hasSelection(): boolean {
    return this.selectedValues.size > 0;
  }

  protected get showsSelectAll(): boolean {
    return this.showSelectAll() && this.filteredOptions().length > 0;
  }

  protected get selectAllState(): 'all' | 'some' | 'none' {
    const options = this.filteredOptions();
    const selectedCount = options.filter(option => this.isSelected(option)).length;
    if (selectedCount === 0) return 'none';
    return selectedCount === options.length ? 'all' : 'some';
  }

  protected labelOf(option: TOption): string {
    return String((option as Record<string, unknown>)[this.labelKey()] ?? '');
  }

  protected isSelected(option: TOption): boolean {
    return this.selectedValues.has(this.valueOf(option));
  }

  protected toggleOption(option: TOption, checked: boolean): void {
    if (this.disabled) return;
    const value = this.valueOf(option);
    if (checked) {
      this.selectedValues.add(value);
    } else {
      this.selectedValues.delete(value);
    }
    this.emitChange();
  }

  protected toggleSelectAll(): void {
    if (this.disabled) return;
    const select = this.selectAllState !== 'all';
    for (const option of this.filteredOptions()) {
      if (select) {
        this.selectedValues.add(this.valueOf(option));
      } else {
        this.selectedValues.delete(this.valueOf(option));
      }
    }
    this.emitChange();
  }

  protected onWrapperClick(event: MouseEvent): void {
    if (this.disabled) return;
    if (this.isOpen && event.target === this.searchInputRef?.nativeElement) return;
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  // The blocker owns primary clicks: it closes on its own, and the clicks it lets through began inside.
  protected onOverlayOutsideClick(event: MouseEvent): void {
    if (event.type === 'click' && this.outsideBlocker.active) return;
    this.close();
  }

  protected onClearClick(event: Event): void {
    event.stopPropagation();
    if (this.disabled) return;
    this.clear();
  }

  protected onInput(): void {
    this.searchQuery.set(this.searchCtrl.value);
    this.queueSearchChange(this.searchCtrl.value);
    if (this.isOpen) {
      this.cdr.markForCheck();
    } else {
      this.openPanel(false);
    }
    this.setActiveIndex(this.filteredOptions().length > 0 ? 0 : null);
  }

  protected onFocus(event: FocusEvent): void {
    if (!this.isOpen) (event.target as HTMLInputElement).select();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled || event.isComposing || event.keyCode === 229) return;
    if (isNavigationKey(event.key)) {
      this.onNavigationKey(event, event.key);
      return;
    }
    switch (event.key) {
      case 'Enter':
        event.preventDefault();
        if (this.isOpen) {
          this.toggleActiveRow();
        } else {
          this.open();
        }
        break;
      case 'Escape':
        if (this.isOpen) {
          this.close();
          event.stopPropagation();
        }
        break;
      case 'Tab':
        if (this.isOpen) this.close();
        break;
    }
  }

  protected get activeDescendant(): string | null {
    const index = this.activeIndex;
    if (!this.isOpen || index === null || index >= this.filteredOptions().length) return null;
    if (index === -1) return this.showsSelectAll ? `${this.uid}-all` : null;
    return `${this.uid}-opt-${index}`;
  }

  private get isRequired(): boolean {
    return this.required() || !!this.ngControl?.control?.hasValidator(Validators.required);
  }

  private hasOuterError(): boolean {
    if (!this.ngControl) return false;
    return this.defaultErrorStateMatcher.isErrorState(
      this.ngControl?.control ?? null,
      this.parentFormGroup ?? this.parentForm,
    );
  }

  private closePanel(markTouched: boolean): void {
    if (!this.isOpen) return;
    this.scrollWatcher.stop();
    this.outsideBlocker.stop();
    this.isOpen = false;
    this.activeIndex = null;
    this.searchQuery.set('');
    this.queueSearchChange('');
    this.searchCtrl.setValue(this.selectionSummary(), { emitEvent: false });
    const inputEl = this.searchInputRef?.nativeElement;
    if (inputEl && inputEl === inputEl.ownerDocument.activeElement) inputEl.select();
    if (markTouched) this.onTouched();
    this.cdr.markForCheck();
  }

  private onNavigationKey(event: KeyboardEvent, key: NavigationKey): void {
    const wasOpen = this.isOpen;
    if (!wasOpen && key !== 'ArrowDown' && key !== 'ArrowUp') return;
    event.preventDefault();
    if (!wasOpen) this.open();
    const current = wasOpen ? this.activeIndex : null;
    const index = nextActiveIndex(current, key, this.filteredOptions().length, this.showsSelectAll);
    this.setActiveIndex(index, !wasOpen);
  }

  private setActiveIndex(index: number | null, deferScroll = false): void {
    this.activeIndex = index;
    if (index !== null && index >= 0) {
      if (deferScroll) {
        setTimeout(() => this.scrollRowIntoView(index));
      } else {
        this.scrollRowIntoView(index);
      }
    }
    this.cdr.markForCheck();
  }

  private scrollRowIntoView(index: number): void {
    const viewport = this.viewportRef;
    if (!viewport) return;
    const top = index * ROW_HEIGHT;
    const offset = viewport.measureScrollOffset();
    const size = viewport.elementRef.nativeElement.clientHeight;
    if (top < offset) {
      viewport.scrollToOffset(top);
    } else if (top + ROW_HEIGHT > offset + size) {
      viewport.scrollToOffset(top + ROW_HEIGHT - size);
    }
  }

  private toggleActiveRow(): void {
    if (this.activeIndex === null) return;
    if (this.activeIndex === -1) {
      if (this.showsSelectAll) this.toggleSelectAll();
      return;
    }
    const option = this.filteredOptions()[this.activeIndex];
    if (option) this.toggleOption(option, !this.isSelected(option));
  }

  private openPanel(clearSearch: boolean): void {
    if (this.disabled || !isPlatformBrowser(this.platformId) || !this.triggerElRef) return;
    const triggerEl = this.triggerElRef.nativeElement;
    const width = triggerEl.getBoundingClientRect().width;
    this.overlayWidth = width > 0 ? width : DEFAULT_PANEL_WIDTH;
    if (clearSearch) {
      this.searchCtrl.setValue('', { emitEvent: false });
      this.searchQuery.set('');
    }
    this.selectedAtOpen.set(new Set(this.selectedValues));
    this.activeIndex = null;
    this.isOpen = true;
    this.scrollWatcher.start(triggerEl, () => this.close());
    if (this.blockScroll()) {
      const inPane = (target: Node) => !!this.connectedOverlay?.overlayRef?.overlayElement.contains(target);
      this.outsideBlocker.start({
        isInside: target => triggerEl.contains(target) || inPane(target),
        allowsScroll: inPane,
        onOutsideClick: () => this.close(),
      });
    }
    this.cdr.detectChanges();
  }

  private valueOf(option: TOption): TValue {
    return (option as Record<string, unknown>)[this.valueKey()] as TValue;
  }

  private selectionSummary(): string {
    const count = this.selectedValues.size;
    if (count === 0) return '';
    if (count > 1) return this.selectedText()(count);
    const [value] = this.selectedValues;
    const option = this.options().find(o => this.valueOf(o) === value);
    return option ? this.labelOf(option) : String(value);
  }

  // In 'scroll' overflow mode a horizontal scrollbar can appear and cover the last row of a list sized to fit its rows exactly.
  private watchListWidth(viewportEl: HTMLElement | undefined): void {
    this.stopListResize();
    this.stopListResize = () => {};
    const contentWrapper = viewportEl?.querySelector('.cdk-virtual-scroll-content-wrapper');
    if (!viewportEl || !contentWrapper) return;
    this.stopListResize = observeSize(contentWrapper, () => {
      const scrollbarHeight = viewportEl.offsetHeight - viewportEl.clientHeight;
      if (scrollbarHeight === this.horizontalScrollbarHeight) return;
      this.horizontalScrollbarHeight = scrollbarHeight;
      this.cdr.detectChanges();
    });
  }

  // A template (mousemove) binding would run app-wide change detection on every pixel in a zone.js app.
  private watchRowHover(panelEl: HTMLElement | undefined): void {
    this.stopRowHover();
    this.stopRowHover = () => {};
    if (!panelEl) return;
    this.ngZone.runOutsideAngular(() => panelEl.addEventListener('mousemove', this.onPanelMousemove));
    this.stopRowHover = () => panelEl.removeEventListener('mousemove', this.onPanelMousemove);
  }

  private queueSearchChange(term: string): void {
    clearTimeout(this.searchTimer);
    if (term === this.lastEmittedSearch) return;
    this.searchTimer = setTimeout(() => {
      if (term === this.lastEmittedSearch) return;
      this.lastEmittedSearch = term;
      this.searchChange.emit(term);
    }, this.searchDebounce());
  }

  private emitChange(): void {
    this.onChange([...this.selectedValues]);
    this.selectionChange.emit([...this.selectedValues]);
    this.selectedOptionsChange.emit(this.options().filter(option => this.selectedValues.has(this.valueOf(option))));
    this.cdr.markForCheck();
  }
}
