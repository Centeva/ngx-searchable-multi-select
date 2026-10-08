import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  forwardRef,
} from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import {
  ConnectedPosition,
  Overlay,
  OverlayModule,
  ScrollStrategy,
} from '@angular/cdk/overlay';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import { SelectOption } from './select-option';

@Component({
  selector: 'ngx-searchable-multi-select',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    OverlayModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    ScrollingModule,
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SearchableMultiSelectComponent),
      multi: true,
    },
  ],
  templateUrl: './searchable-multi-select.component.html',
  styleUrls: ['./searchable-multi-select.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchableMultiSelectComponent implements ControlValueAccessor, AfterViewInit, OnDestroy {
  @Input() options: SelectOption[] = [];
  @Input() displayProperty: string = 'Name';
  @Input() valueProperty: string = 'Name';
  @Input() placeholder: string = 'Search...';
  @Input() tooltip: string = '';

  @Output() selectionChange = new EventEmitter<string[]>();

  @ViewChild('triggerOrigin', { read: ElementRef }) private triggerElRef!: ElementRef;
  @ViewChild(CdkVirtualScrollViewport) private set viewport(viewport: CdkVirtualScrollViewport | undefined) {
    this.watchListWidth(viewport?.elementRef.nativeElement);
  }

  public readonly uid = `smsc-${Math.random().toString(36).slice(2, 9)}`;
  public scrollStrategy: ScrollStrategy;
  public readonly searchCtrl = new FormControl('');
  public selectedValues = new Set<string>();
  public isOpen = false;
  public overlayWidth = 260;
  public readonly overlayPositions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  ];

  private activeSearchQuery = '';
  private panelOptions: SelectOption[] = [];
  private onChange: (val: string[]) => void = () => {};
  private onTouched: () => void = () => {};
  private wheelBlockedEl: HTMLElement | null = null;
  private scrollWatchedEls: HTMLElement[] = [];
  private wheelBlocker = (e: Event) => e.preventDefault();
  private scrollCloser = () => {
    if (this.isOpen) this.closePanel();
  };
  private resizeObserver: ResizeObserver | null = null;
  private listWidthObserver: ResizeObserver | null = null;
  private horizontalScrollbarHeight = 0;

  constructor(private cdr: ChangeDetectorRef, private overlay: Overlay) {
    this.scrollStrategy = this.overlay.scrollStrategies.close();
  }

  ngAfterViewInit(): void {
    if (!this.triggerElRef?.nativeElement || typeof ResizeObserver === 'undefined') return;
    // ResizeObserver callbacks run outside the zone, so update the open panel directly instead of ticking the whole app.
    this.resizeObserver = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width;
      if (!this.isOpen || !(width > 0) || width === this.overlayWidth) return;
      this.overlayWidth = width;
      this.cdr.detectChanges();
    });
    this.resizeObserver.observe(this.triggerElRef.nativeElement);
  }

  ngOnDestroy(): void {
    this.unblockPageScroll();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.listWidthObserver?.disconnect();
    this.listWidthObserver = null;
  }

  get filteredOptions(): SelectOption[] {
    const q = this.activeSearchQuery.toLowerCase();
    if (q) {
      return this.options.filter(o => (o[this.displayProperty] as string)?.toLowerCase().includes(q));
    }
    return this.panelOptions;
  }

  get listHeight(): number {
    return Math.min(this.filteredOptions.length * 48, 256) + this.horizontalScrollbarHeight;
  }

  get selectedCount(): number {
    return this.selectedValues.size;
  }

  trackByValue = (_: number, option: SelectOption) => option[this.valueProperty];

  private get selectionSummary(): string {
    if (this.selectedValues.size === 0) return '';
    if (this.selectedValues.size === 1) {
      const val = [...this.selectedValues][0];
      const opt = this.options.find(o => o[this.valueProperty] === val);
      return (opt?.[this.displayProperty] as string) ?? val;
    }
    return `${this.selectedValues.size} selected`;
  }

  isSelected(option: SelectOption): boolean {
    return this.selectedValues.has(option[this.valueProperty] as string);
  }

  toggleOption(option: SelectOption, checked: boolean): void {
    const val = option[this.valueProperty] as string;
    if (checked) {
      this.selectedValues.add(val);
    } else {
      this.selectedValues.delete(val);
    }
    this.emitChange();
  }

  onWrapperClick(): void {
    if (this.isOpen) {
      this.closePanel();
    } else {
      this.openPanel();
    }
  }

  onInput(): void {
    this.activeSearchQuery = this.searchCtrl.value ?? '';
    if (!this.isOpen) {
      this.openPanel(false);
    } else {
      this.cdr.markForCheck();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.closePanel();
      event.stopPropagation();
    }
  }

  openPanel(clearSearch = true): void {
    if (this.triggerElRef?.nativeElement) {
      const rect = this.triggerElRef.nativeElement.getBoundingClientRect();
      this.overlayWidth = rect.width > 0 ? rect.width : 260;
    }
    if (clearSearch) {
      this.searchCtrl.setValue('', { emitEvent: false });
    }
    this.activeSearchQuery = '';
    this.buildPanelOptions();
    this.isOpen = true;
    this.blockPageScroll();
    this.cdr.detectChanges();
  }

  closePanel(): void {
    this.unblockPageScroll();
    this.isOpen = false;
    this.searchCtrl.setValue(this.selectionSummary, { emitEvent: false });
    this.onTouched();
    this.cdr.markForCheck();
  }

  clear(event: Event): void {
    event.stopPropagation();
    this.selectedValues.clear();
    this.activeSearchQuery = '';
    this.searchCtrl.setValue('', { emitEvent: false });
    this.emitChange();
    this.cdr.markForCheck();
  }

  reset(): void {
    this.selectedValues.clear();
    this.searchCtrl.setValue('', { emitEvent: false });
    this.isOpen = false;
    this.cdr.markForCheck();
  }

  writeValue(val: string[]): void {
    this.selectedValues = new Set(val ?? []);
    this.searchCtrl.setValue(this.selectionSummary, { emitEvent: false });
    this.cdr.markForCheck();
  }

  setDisabledState(isDisabled: boolean): void {
    if (isDisabled) {
      this.searchCtrl.disable({ emitEvent: false });
    } else {
      this.searchCtrl.enable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (val: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  private buildPanelOptions(): void {
    const selected = this.options.filter(o => this.isSelected(o));
    const unselected = this.options.filter(o => !this.isSelected(o));
    this.panelOptions = [...selected, ...unselected];
  }

  private blockPageScroll(): void {
    this.unblockPageScroll();
    let el: HTMLElement | null = this.triggerElRef?.nativeElement ?? null;
    while (el && el !== document.documentElement) {
      const style = window.getComputedStyle(el);
      const oy = style.overflowY;
      const ox = style.overflowX;
      if (oy === 'auto' || oy === 'scroll' || ox === 'auto' || ox === 'scroll') {
        if (!this.wheelBlockedEl) {
          this.wheelBlockedEl = el;
          el.addEventListener('wheel', this.wheelBlocker, { passive: false });
          el.addEventListener('touchmove', this.wheelBlocker, { passive: false });
        }
        el.addEventListener('scroll', this.scrollCloser);
        this.scrollWatchedEls.push(el);
      }
      el = el.parentElement;
    }
  }

  private unblockPageScroll(): void {
    if (this.wheelBlockedEl) {
      this.wheelBlockedEl.removeEventListener('wheel', this.wheelBlocker);
      this.wheelBlockedEl.removeEventListener('touchmove', this.wheelBlocker);
      this.wheelBlockedEl = null;
    }
    this.scrollWatchedEls.forEach(el => el.removeEventListener('scroll', this.scrollCloser));
    this.scrollWatchedEls = [];
  }

  // Rows are max-content wide, so a horizontal scrollbar can appear and eat into a list sized to fit its rows exactly.
  private watchListWidth(viewportEl: HTMLElement | undefined): void {
    this.listWidthObserver?.disconnect();
    this.listWidthObserver = null;
    const contentWrapper = viewportEl?.querySelector('.cdk-virtual-scroll-content-wrapper');
    if (!viewportEl || !contentWrapper || typeof ResizeObserver === 'undefined') return;
    this.listWidthObserver = new ResizeObserver(() => {
      const scrollbarHeight = viewportEl.offsetHeight - viewportEl.clientHeight;
      if (scrollbarHeight === this.horizontalScrollbarHeight) return;
      this.horizontalScrollbarHeight = scrollbarHeight;
      this.cdr.detectChanges();
    });
    this.listWidthObserver.observe(contentWrapper);
  }

  private emitChange(): void {
    const arr = [...this.selectedValues];
    this.onChange(arr);
    this.selectionChange.emit(arr);
    this.cdr.markForCheck();
  }
}
