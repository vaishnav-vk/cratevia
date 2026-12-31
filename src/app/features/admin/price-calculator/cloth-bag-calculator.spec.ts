import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ClothBagCalculator } from './cloth-bag-calculator';

describe('ClothBagCalculator', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClothBagCalculator],
      providers: [provideHttpClient()],
    }).compileComponents();
  });

  it('should format INR values with Indian number grouping and compute profit', () => {
    const fixture = TestBed.createComponent(ClothBagCalculator);
    const comp = fixture.componentInstance;
    expect(comp.formatInr(2250)).toBe('₹2,250');
    expect(comp.showPriceList()).toBe(false);

    comp.estimate.set({
      size: '22x25x10 cm',
      qty: 50,
      min_qty: 50,
      ok_qty: true,
      print_type: 'single',
      sides: 1,
      printed: true,
      buffer_per_bag: 0,
      board_charge_value: 500,
      courier_note: 'Courier charge added when bags are ready',
      options: [],
      selected: {
        index: 0,
        id: 'a-gusset',
        group: 'A',
        size: '22x25x10 cm',
        variant: 'Plain bag with side gusset',
        bag_price: 30,
        print_per_side: 5,
        print_per_bag: 5,
        unit_total: 35,
        bags_subtotal: 1750,
        board_charge: 500,
        total: 2250,
      },
      quote_text: '',
    });
    comp.setProfitPercent(10);
    expect(comp.profitBreakdown()?.profitAmount).toBe(225);
    expect(comp.profitBreakdown()?.newTotal).toBe(2475);
  });
});
