import { Component } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-quotation',
  styleUrl: './quotation.css',
  templateUrl: './quotation.html',
})
export class Quotation {
   submitted = false;

  submitQuote(event: Event) {
    event.preventDefault();
    this.submitted = true;
  }
}
