import { Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { Observable } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { resolveTypedSelection, selectionRequiredValidator } from 'app/shared/autocomplete/autocomplete-selection';
import { IApsOrder } from '../aps-order.model';

@Component({
  selector: 'jhi-aps-order-select',
  standalone: true,
  imports: [AsyncPipe, MatAutocompleteModule, ReactiveFormsModule],
  templateUrl: './aps-order-select.component.html',
  styleUrl: './aps-order-select.component.scss',
})
export class ApsOrderSelectComponent implements OnInit, OnChanges {
  @Input() control: FormControl<IApsOrder | string | null> = new FormControl('');
  @Input() cl: string = 'w-20';
  /** id of the inner input, referenced by the label */
  @Input() inputId: string = 'field_apsOrderSelect';
  /** Orders to choose from */
  @Input() options: IApsOrder[] = [];

  filteredOrders!: Observable<IApsOrder[]>;
  @ViewChild(MatAutocompleteTrigger) autocompleteTrigger?: MatAutocompleteTrigger;

  displayPeriod(order: IApsOrder | null): string {
    return order?.period?.toString() ?? '';
  }

  onBlur(): void {
    // while the panel is open the user may be clicking an option; the (closed) handler resolves the text instead
    if (!this.autocompleteTrigger?.panelOpen) {
      this.resolveTypedText();
    }
  }

  resolveTypedText(): void {
    resolveTypedSelection(this.control, this.options, order => order.period?.toString());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ('options' in changes) {
      this.filteredOrders = this.control.valueChanges.pipe(
        startWith(''),
        map(value => {
          const period = typeof value === 'string' ? value.trim() : value?.period?.toString();
          return period ? this.options.filter(order => order.period?.toString().includes(period)) : this.options.slice();
        }),
      );
    }
  }

  ngOnInit(): void {
    this.control.addValidators(selectionRequiredValidator);
    this.control.updateValueAndValidity({ emitEvent: false });
  }
}
