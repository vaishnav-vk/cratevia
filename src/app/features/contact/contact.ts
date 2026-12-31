import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { EnquiryService } from '../../core/services/enquiry';
import { SiteContentService } from '../../core/services/site-content.service';
import { ToastService } from '../../core/services/toast.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';

@Component({
  selector: 'app-contact',
  imports: [FormsModule, ScrollRevealDirective],
  templateUrl: './contact.html',
  styleUrl: './contact.css',
})
export class Contact {
  readonly site = inject(SiteContentService);
  private readonly enquiryService = inject(EnquiryService);
  private readonly toast = inject(ToastService);

  name = '';
  phone = '';
  email = '';
  service = '';
  message = '';
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal('');
  readonly openFaq = signal<number | null>(0);

  readonly quickServices = [
    'Paper Bags',
    'Cloth Bags',
    'Custom Boxes',
    'Marketing Tags',
    'Website Works',
    'Automation',
    'Fancy Mobile Numbers',
  ];

  readonly faqs = [
    {
      q: 'What is the minimum order for custom paper or cloth bags?',
      a: 'We support both boutique runs and bulk wholesale orders. Message us on WhatsApp with your preferred size for an instant quote.',
    },
    {
      q: 'How does purchasing a fancy mobile number work?',
      a: 'Browse our live inventory under Fancy Numbers, note the exact listed price, and click Reserve or WhatsApp us. We handle quick verification and seamless transfer.',
    },
    {
      q: 'Do you build custom websites and business automations?',
      a: 'Yes! From sleek portfolio and e-commerce websites to automated WhatsApp notifications, lead capture forms, and custom dashboards.',
    },
    {
      q: 'Do you ship pan-India?',
      a: 'Yes, we deliver packaging, marketing tags, and NFC cards nationwide.',
    },
  ];

  readonly displayPhone = computed(() => this.site.settings().contact_phone || '+91 9947002288');
  readonly cleanPhone = computed(() => this.displayPhone().replace(/[^\d+]/g, ''));
  readonly whatsappLink = computed(() => {
    const raw = (this.site.settings().contact_whatsapp || this.displayPhone()).replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw || '919947002288';
    return `https://wa.me/${phone}?text=${encodeURIComponent('Hi Cratevia! I would like to discuss a project.')}`;
  });

  pickService(label: string): void {
    this.service = label;
  }

  toggleFaq(index: number): void {
    this.openFaq.update(curr => (curr === index ? null : index));
  }

  async submitForm(): Promise<void> {
    const cleanPhone = this.phone.trim();
    const digits = cleanPhone.replace(/\D/g, '');
    if (!this.name.trim() || !cleanPhone || !this.email.trim() || !this.service || !this.message.trim()) {
      this.errorMessage.set('Please complete all required fields, including your mobile number.');
      return;
    }
    if (digits.length < 7 || digits.length > 15) {
      this.errorMessage.set('Please enter a valid mobile number (7 to 15 digits).');
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set('');
    this.submitted.set(false);
    try {
      await firstValueFrom(
        this.enquiryService.submitEnquiry({
          name: this.name.trim(),
          phone: cleanPhone,
          email: this.email.trim(),
          service: this.service,
          message: this.message.trim(),
        })
      );
      this.submitted.set(true);
      this.toast.show('Enquiry received! Our team will reach out shortly.');
      this.name = '';
      this.phone = '';
      this.email = '';
      this.service = '';
      this.message = '';
    } catch {
      this.errorMessage.set('Could not send message right now. Please try again or WhatsApp us.');
    } finally {
      this.submitting.set(false);
    }
  }
}
