import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Enquiry {
  name: string;
  email: string;
  service: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class EnquiryService {

  private apiUrl = 'http://127.0.0.1:8000/api/enquiries';

  constructor(private http: HttpClient) {}

  submitEnquiry(data: Enquiry): Observable<any> {
    return this.http.post(this.apiUrl, data);
  }
}