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

  it('should allow editable optional creator name, multiple product images, and discounts', () => {
    const fixture = TestBed.createComponent(QuotationMaker);
    const comp = fixture.componentInstance;
    comp.draft.created_by_name = 'Arjun';
    expect(comp.currentCreatorLabel).toBe('Arjun');
    comp.draft.created_by_name = '';
    expect(comp.currentCreatorLabel).toBe('');
    comp.draft.items = [
      {
        product: 'Kraft Bags',
        size: '10x12',
        quantity: 500,
        rate: 20,
        amount: 10000,
        images: ['data:image/jpeg;base64,/9j/A', 'data:image/jpeg;base64,/9j/B'],
      },
    ];
    expect(comp.itemImages(comp.draft.items[0]).length).toBe(2);
    comp.removeItemImageAt(comp.draft.items[0], 0);
    expect(comp.itemImages(comp.draft.items[0]).length).toBe(1);
    comp.clearItemImage(comp.draft.items[0]);
    expect(comp.itemImages(comp.draft.items[0]).length).toBe(0);

    // Discount % calculation & 50/50 split on discounted total
    comp.setDiscountType('percent');
    comp.draft.discount_value = 10;
    expect(comp.subtotal).toBe(10000);
    expect(comp.discountAmount).toBe(1000);
    expect(comp.grandTotal).toBe(9000);
    expect(comp.halfAdvance).toBe(4500);
    expect(comp.halfDelivery).toBe(4500);

    // Flat discount
    comp.setDiscountType('flat');
    comp.draft.discount_value = 500;
    expect(comp.grandTotal).toBe(9500);
  });
});
