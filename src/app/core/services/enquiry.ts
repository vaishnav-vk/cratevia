import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface Enquiry {
  name: string;
  phone: string;
  email: string;
  service: string;
  message: string;
}

@Service()
export class EnquiryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/enquiries';

  submitEnquiry(data: Enquiry): Observable<{ status: string; message: string; id: number }> {
    return this.http.post<{ status: string; message: string; id: number }>(this.apiUrl, data);
  }
}
