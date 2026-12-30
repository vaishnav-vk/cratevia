import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then(m => m.Home),
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about').then(m => m.About),
  },
  {
    path: 'services',
    loadComponent: () => import('./features/services/services').then(m => m.Services),
  },
  {
    path: 'our-work',
    loadComponent: () => import('./features/portfolio/portfolio').then(m => m.Portfolio),
  },
  {
    path: 'fancy-numbers',
    loadComponent: () =>
      import('./features/fancy-numbers/fancy-numbers-story').then(m => m.FancyNumbersStoryPage),
  },
  {
    path: 'fancy-numbers/catalog',
    loadComponent: () =>
      import('./features/fancy-numbers/fancy-numbers').then(m => m.FancyNumbersPage),
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/contact/contact').then(m => m.Contact),
  },
  {
    path: 'request-a-quote',
    loadComponent: () => import('./features/quotation/quotation').then(m => m.Quotation),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/admin/admin').then(m => m.AdminPage),
  },
  {
    path: 'admin',
    loadComponent: () => import('./features/admin/admin').then(m => m.AdminPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
