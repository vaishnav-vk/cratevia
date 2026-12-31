import { TestBed } from '@angular/core/testing';
import { WebsiteCalculator } from './website-calculator';

describe('WebsiteCalculator', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WebsiteCalculator],
    }).compileComponents();
  });

  it('should compute static 4-page combo and extra pages at ₹250 each', () => {
    const fixture = TestBed.createComponent(WebsiteCalculator);
    const comp = fixture.componentInstance;
    expect(comp.estimateTotal()).toBe(4999);
    comp.staticTotalPages.set(7); // 3 extra pages * 250 = 750
    expect(comp.chargeableStaticPages()).toBe(3);
    expect(comp.estimateTotal()).toBe(5749);
  });

  it('should compute dynamic single admin and advanced pro starting prices', () => {
    const fixture = TestBed.createComponent(WebsiteCalculator);
    const comp = fixture.componentInstance;
    comp.selectTier('dynamic_single');
    comp.extraStaticPages.set(2);
    expect(comp.estimateTotal()).toBe(8499);
    comp.selectTier('dynamic_pro');
    comp.extraStaticPages.set(0);
    expect(comp.estimateTotal()).toBe(9999);
  });
});
