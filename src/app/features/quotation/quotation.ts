
import { Component, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import {
  EnquiryService,
  Enquiry
} from '../../core/services/enquiry';

@Component({
  imports: [FormsModule],
  selector: 'app-quotation',
  styleUrl: './quotation.css',
  templateUrl: './quotation.html',
})
export class Quotation {

  name = '';
  email = '';
  service = '';
  message = '';

  submitted = false;
  submitting = false;
  errorMessage = '';

  constructor(
    private enquiryService: EnquiryService,
    private cdr: ChangeDetectorRef
  ) {}

  submitQuote() {

    const enquiry: Enquiry = {
      name: this.name,
      email: this.email,
      service: this.service,
      message: this.message
    };

    this.submitting = true;
    this.submitted = false;
    this.errorMessage = '';

    this.enquiryService.submitEnquiry(enquiry)
      .pipe(
        finalize(() => {
          this.submitting = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({

        next: (response) => {
          console.log('Enquiry submitted:', response);

          this.submitted = true;

          this.name = '';
          this.email = '';
          this.service = '';
          this.message = '';

          this.cdr.detectChanges();
        },

        error: (error) => {
          console.error('Enquiry error:', error);

          this.errorMessage =
            'Something went wrong. Please try again.';

          this.cdr.detectChanges();
        }

      });
  }
}
