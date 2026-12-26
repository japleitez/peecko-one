import { FormControl } from '@angular/forms';
import { EMPTY, Observable, of } from 'rxjs';
import { catchError, map, startWith, switchMap, tap } from 'rxjs/operators';

import { ICustomer } from 'app/entities/customer/customer.model';
import { selectedOption } from 'app/shared/autocomplete/autocomplete-selection';
import { IApsPlan } from '../aps-plan.model';
import { ApsPlanService } from '../service/aps-plan.service';

/** Loads the active plans of a customer; undefined until they are loaded. */
function activePlansOfCustomer(customer: ICustomer, apsPlanService: ApsPlanService): Observable<IApsPlan[] | undefined> {
  return apsPlanService.query({ customerId: customer.id, state: 'ACTIVE', size: 1000, sort: ['contract,asc'] }).pipe(
    map(res => res.body ?? []),
    // the error interceptor reports the failure; the selection must keep working afterwards
    catchError(() => EMPTY),
    startWith(undefined),
  );
}

/**
 * Links an optional plan field to an optional customer field: only the active plans of the selected customer are offered,
 * and a selected plan of another customer is cleared. Unlike in plansOfSelectedCustomer, a single plan is not selected
 * automatically, because an empty plan field stands for all plans.
 *
 * @returns the plans to choose from, or undefined to choose from the plans of all customers.
 */
export function plansOfOptionalCustomer(
  customerControl: FormControl<ICustomer | string | null>,
  apsPlanControl: FormControl<IApsPlan | string | null>,
  apsPlanService: ApsPlanService,
): Observable<IApsPlan[] | undefined> {
  return selectedOption(customerControl).pipe(
    tap(customer => {
      const { value: apsPlan } = apsPlanControl;
      if (customer && apsPlan && typeof apsPlan !== 'string' && apsPlan.customer?.id !== customer.id) {
        apsPlanControl.setValue(null);
      }
    }),
    switchMap(customer => (customer ? activePlansOfCustomer(customer, apsPlanService).pipe(map(plans => plans ?? [])) : of(undefined))),
  );
}

/**
 * Links a plan field to a customer field: when the customer changes, the plan is cleared and the active plans of the new
 * customer are loaded; a single plan is selected automatically.
 *
 * @returns the plans to choose from, or undefined until they are loaded.
 */
export function plansOfSelectedCustomer(
  customerControl: FormControl<ICustomer | string | null>,
  apsPlanControl: FormControl<IApsPlan | string | null>,
  apsPlanService: ApsPlanService,
): Observable<IApsPlan[] | undefined> {
  return selectedOption(customerControl).pipe(
    tap(() => apsPlanControl.reset()),
    switchMap(customer =>
      customer
        ? activePlansOfCustomer(customer, apsPlanService).pipe(
            tap(plans => {
              if (plans?.length === 1) {
                apsPlanControl.setValue(plans[0]);
              }
            }),
          )
        : of(undefined),
    ),
  );
}
