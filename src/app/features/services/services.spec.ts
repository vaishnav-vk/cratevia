import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Services } from './services';

describe('Services', () => {
  let component: Services;
  let fixture: ComponentFixture<Services>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Services],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Services);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and calculate website customizations accurately', () => {
    expect(component).toBeTruthy();
    expect(component.calcTotal()).toBe(4999);
    component.calcPages.set(6); // 2 extra * 250 = 500
    expect(component.calcTotal()).toBe(5499);
    component.selectWebTier('dynamic_single');
    expect(component.calcTotal()).toBe(7999);
    component.selectWebTier('dynamic_pro');
    expect(component.calcTotal()).toBe(9999);
  });
});
