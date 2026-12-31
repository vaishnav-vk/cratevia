import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ExpenseDashboard } from './expense-dashboard';

describe('ExpenseDashboard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExpenseDashboard],
      providers: [provideHttpClient()],
    }).compileComponents();
  });

  it('should compute margin percentage and INR formatting cleanly', () => {
    const fixture = TestBed.createComponent(ExpenseDashboard);
    const comp = fixture.componentInstance;
    expect(comp.marginPct(10000, 2500)).toBe('25.0%');
    expect(comp.marginPct(0, 0)).toBe('0%');
    expect(comp.formatInr(125000)).toBe('₹1,25,000');
  });
});
