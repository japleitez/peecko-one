import { Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, EMPTY, finalize, Observable } from 'rxjs';
import { AgencyArrayResponseType } from '../../agency/service/agency.service';
import { map, startWith } from 'rxjs/operators';
import { resolveTypedSelection, selectionRequiredValidator } from 'app/shared/autocomplete/autocomplete-selection';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanService } from '../service/aps-plan.service';
import { AsyncPipe } from '@angular/common';
import { MatAutocompleteModule, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { MatOptionModule } from '@angular/material/core';

@Component({
  selector: 'jhi-aps-plan-select',
  standalone: true,
  imports: [AsyncPipe, MatAutocompleteModule, MatOptionModule, ReactiveFormsModule],
  templateUrl: './aps-plan-select.component.html',
  styleUrl: './aps-plan-select.component.scss',
})
export class ApsPlanSelectComponent implements OnInit, OnChanges {
  @Input() control: FormControl<IApsPlan | string | null> = new FormControl('');
  @Input() cl: string = 'w-20';
  @Input() label: string = 'Aps Plan';
  /** id of the inner input, referenced by the label */
  @Input() inputId: string = 'field_apsPlanSelect';
  /** Plans to choose from; when not given, the trial and active plans of the agency are loaded */
  @Input() options?: IApsPlan[];
  /** Styles the field as a search filter without a label, where text that is not in the list, e.g. part of a contract, is allowed */
  @Input() filter: boolean = false;
  @Input() placeholder: string = '';
  @Input() set disabled(value: boolean) {
    this.disableControl(value);
  }
  public isLoading: boolean = false;
  plans: IApsPlan[] = [];
  filteredPlans!: Observable<IApsPlan[]>;
  @ViewChild(MatAutocompleteTrigger) autocompleteTrigger?: MatAutocompleteTrigger;
  @Input() required!: boolean;

  constructor(protected apsPlanService: ApsPlanService) {}

  displayName(plan: IApsPlan | string | null): string {
    return (typeof plan === 'string' ? plan : plan?.contract) ?? '';
  }

  onBlur(): void {
    // while the panel is open the user may be clicking an option; the (closed) handler resolves the text instead
    if (!this.autocompleteTrigger?.panelOpen) {
      this.resolveTypedText();
    }
  }

  resolveTypedText(): void {
    resolveTypedSelection(this.control, this.plans, plan => plan.contract);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!('options' in changes)) {
      return;
    }
    if (this.options) {
      this._setPlans(this.options);
    } else if (!changes.options.firstChange) {
      this._loadOptions();
    }
  }

  ngOnInit(): void {
    if (!this.filter) {
      this.control.addValidators(selectionRequiredValidator);
      this.control.updateValueAndValidity({ emitEvent: false });
    }
    if (!this.options) {
      this._loadOptions();
    }
  }

  private _loadOptions(): void {
    this.isLoading = true;
    this.apsPlanService
      .queryTrialActive()
      .pipe(
        // the error interceptor reports the failure
        catchError(() => EMPTY),
        finalize(() => (this.isLoading = false)),
      )
      .subscribe({
        next: (res: AgencyArrayResponseType) => {
          // plans to choose from may have been given in the meantime
          if (!this.options) {
            this._setPlans(res.body ?? []);
          }
        },
      });
  }

  private _setPlans(plans: IApsPlan[]): void {
    this.plans = plans;
    this.filteredPlans = this.control.valueChanges.pipe(
      startWith(''),
      map(value => {
        const name = typeof value === 'string' ? value : value?.contract;
        return name ? this._filter(name) : this.plans.slice();
      }),
    );
  }

  private disableControl(value: boolean): void {
    if (value) {
      this.control.disable({ emitEvent: false });
    } else {
      this.control.enable({ emitEvent: false });
    }
  }

  private _filter(name: string): IApsPlan[] {
    const value = name.toUpperCase();
    return this.plans.filter(agency => agency.contract?.toUpperCase().includes(value));
  }
}
