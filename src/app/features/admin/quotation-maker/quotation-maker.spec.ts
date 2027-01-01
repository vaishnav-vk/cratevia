import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { QuotationMaker } from './quotation-maker';

describe('QuotationMaker', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuotationMaker],
      providers: [provideHttpClient()],
    }).compileComponents();
  });

  it('should calculate line amounts, grand total, and 50/50 payment split accurately', () => {
    const fixture = TestBed.createComponent(QuotationMaker);
    const comp = fixture.componentInstance;
    comp.draft.items = [
      { product: 'Paper Bags', size: '10x12', quantity: 500, rate: 20, amount: 0 },
      { product: 'Cloth Bags', size: '12x15', quantity: 100, rate: 55, amount: 0 },
    ];
    comp.recalcItem(comp.draft.items[0]);
    comp.recalcItem(comp.draft.items[1]);
    expect(comp.draft.items[0].amount).toBe(10000);
    expect(comp.draft.items[1].amount).toBe(5500);
    expect(comp.grandTotal).toBe(15500);
    expect(comp.halfAdvance).toBe(7750);
    expect(comp.halfDelivery).toBe(7750);
  });

  it('should include mandatory 50% advance and 50% before delivery terms by default', () => {
    const fixture = TestBed.createComponent(QuotationMaker);
    const comp = fixture.componentInstance;
    expect(comp.draft.term_advance.toLowerCase()).toContain('50%');
    expect(comp.draft.term_delivery.toLowerCase()).toContain('50%');
  });

  it('should allow editable optional creator name and optional product image', () => {
    const fixture = TestBed.createComponent(QuotationMaker);
    const comp = fixture.componentInstance;
    comp.draft.created_by_name = 'Arjun';
    expect(comp.currentCreatorLabel).toBe('Arjun');
    comp.draft.created_by_name = '';
    expect(comp.currentCreatorLabel).toBe('');
    comp.draft.items[0].image_url = 'data:image/jpeg;base64,/9j/4AAQ';
    comp.clearItemImage(comp.draft.items[0]);
    expect(comp.draft.items[0].image_url).toBe('');
  });
});
