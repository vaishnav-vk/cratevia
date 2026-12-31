import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { QuotationTracker } from './quotation-tracker';

describe('QuotationTracker', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuotationTracker],
      providers: [provideHttpClient()],
    }).compileComponents();
  });

  it('should define all 6 lifecycle stages in order', () => {
    const fixture = TestBed.createComponent(QuotationTracker);
    const comp = fixture.componentInstance;
    expect(comp.stages.map(s => s.key)).toEqual([
      'quotation_sent',
      'advance_received',
      'in_manufacturing',
      'balance_received',
      'dispatched',
      'closed',
    ]);
    expect(comp.nextStage('quotation_sent')?.key).toBe('advance_received');
    expect(comp.nextStage('in_manufacturing')?.key).toBe('balance_received');
    expect(comp.nextStage('dispatched')?.key).toBe('closed');
    expect(comp.nextStage('closed')).toBeNull();
    expect(comp.stageProgressPct('closed')).toBe(100);
  });
});
