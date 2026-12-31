import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PriceCalculator } from './price-calculator';

describe('PriceCalculator', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PriceCalculator],
      providers: [provideHttpClient()],
    }).compileComponents();
  });

  it('should format INR values with Indian number grouping', () => {
    const fixture = TestBed.createComponent(PriceCalculator);
    const comp = fixture.componentInstance;
    expect(comp.formatInr(15)).toBe('₹15');
    expect(comp.formatInr(14.1)).toBe('₹14.10');
    expect(comp.formatInr(123456.5)).toBe('₹1,23,456.50');
  });

  it('should compute profit amount and new total from the live estimate total and profit %', () => {
    const fixture = TestBed.createComponent(PriceCalculator);
    const comp = fixture.componentInstance;
    comp.estimate.set({
      size: '10x12x4',
      size_label: '10x12x4',
      is_custom: false,
      is_approximate: false,
      qty: 500,
      min_qty: 500,
      ok_qty: true,
      sized: true,
      gold: false,
      color_print: true,
      buffer_per_bag: 2.5,
      block_charge_value: 1850,
      options: [],
      selected: {
        index: 0,
        type: 'Screen printed',
        selling_price: 15,
        bags_subtotal: 7500,
        screen_charge: 700,
        gold_block: 0,
        gold_printed: false,
        min_qty: 500,
        total: 8200,
      },
      quote_text: '',
    });
    comp.setProfitPercent(10);
    expect(comp.profitBreakdown()?.baseTotal).toBe(8200);
    expect(comp.profitBreakdown()?.profitAmount).toBe(820);
    expect(comp.profitBreakdown()?.newTotal).toBe(9020);
    expect(comp.profitBreakdown()?.newPerBag).toBe(18.04);
    expect(comp.showPriceList()).toBe(false);
  });
});
