import { Component } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

import SharedModule from 'app/shared/shared.module';
import { IApsPlan } from '../aps-plan.model';

/** Closes when the user confirms the update and is dismissed otherwise. */
@Component({
  standalone: true,
  templateUrl: './aps-plan-update-confirm-dialog.component.html',
  imports: [SharedModule],
})
export class ApsPlanUpdateConfirmDialogComponent {
  apsPlan?: IApsPlan;

  constructor(protected activeModal: NgbActiveModal) {}

  cancel(): void {
    this.activeModal.dismiss();
  }

  confirm(): void {
    this.activeModal.close();
  }
}
