import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { EnquiryService } from './enquiry';

describe('EnquiryService', () => {
  let service: EnquiryService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient()],
    });
    service = TestBed.inject(EnquiryService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
