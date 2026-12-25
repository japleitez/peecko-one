import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

import { fontAwesomeIcons } from 'app/config/font-awesome-icons';
import { ApsPlanUpdateConfirmDialogComponent } from './aps-plan-update-confirm-dialog.component';

describe('ApsPlan update confirmation dialog', () => {
  let fixture: ComponentFixture<ApsPlanUpdateConfirmDialogComponent>;
  const activeModal = { close: jest.fn(), dismiss: jest.fn() };

  const click = (dataCy: string): void => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-cy="${dataCy}"]`)!.click();
  };

  beforeEach(() => {
    jest.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [ApsPlanUpdateConfirmDialogComponent],
      providers: [{ provide: NgbActiveModal, useValue: activeModal }],
    });
    TestBed.inject(FaIconLibrary).addIcons(...fontAwesomeIcons);
    fixture = TestBed.createComponent(ApsPlanUpdateConfirmDialogComponent);
    fixture.componentInstance.apsPlan = { id: 1, contract: 'ACME202601' };
    fixture.detectChanges();
  });

  it('should close only when the update is confirmed', () => {
    click('entityConfirmUpdateButton');
    expect(activeModal.close).toHaveBeenCalled();
    expect(activeModal.dismiss).not.toHaveBeenCalled();
  });

  it('should be dismissed on cancel', () => {
    click('entityCancelUpdateButton');
    expect(activeModal.dismiss).toHaveBeenCalled();
    expect(activeModal.close).not.toHaveBeenCalled();
  });
});
