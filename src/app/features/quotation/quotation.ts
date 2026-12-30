import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { EnquiryService } from '../../core/services/enquiry';
import { SiteContentService } from '../../core/services/site-content.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-quotation',
  imports: [FormsModule],
  templateUrl: './quotation.html',
  styleUrl: './quotation.css',
})
export class Quotation implements OnInit {
  readonly site = inject(SiteContentService);
  private readonly route = inject(ActivatedRoute);
  private readonly enquiryService = inject(EnquiryService);
  private readonly toast = inject(ToastService);

  name = '';
  email = '';
  service = '';
  message = '';
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal('');

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const svc = params.get('service');
      const num = params.get('number');
      const price = params.get('price');
      if (svc) this.service = svc;
      if (num) {
        this.service = 'Fancy Mobile Numbers';
        const priceSuffix = price ? ` (${price})` : '';
        this.message = `Hi, I would like to reserve / enquire about the fancy mobile number: ${num}${priceSuffix}.`;
      }
    });
  }

  async submitQuote(): Promise<void> {
    if (!this.name.trim() || !this.email.trim() || !this.service || !this.message.trim()) {
      this.errorMessage.set('Please complete all required fields.');
      return;
    }
    this.submitting.set(true);
    this.submitted.set(false);
    this.errorMessage.set('');
    try {
      await firstValueFrom(
        this.enquiryService.submitEnquiry({
          name: this.name.trim(),
          email: this.email.trim(),
          service: this.service,
          message: this.message.trim(),
        })
      );
      this.submitted.set(true);
      this.toast.show('Quotation request submitted!');
      this.name = '';
      this.email = '';
      this.service = '';
      this.message = '';
    } catch {
      this.errorMessage.set('Unable to submit enquiry. Please check your details and try again.');
    } finally {
      this.submitting.set(false);
    }
  }
}
