import { Component } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-portfolio',
  styleUrl: './portfolio.css',
  templateUrl: './portfolio.html',
})
export class Portfolio {
   selectedCategory = 'All';

  projects = [
    {
      name: 'Natura',
      category: 'Packaging',
      type: 'Skincare Packaging',
      image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=900'
    },
    {
      name: 'Black Edition',
      category: 'Branding',
      type: 'Brand Identity',
      image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=900'
    },
    {
      name: 'Monochrome',
      category: 'Website',
      type: 'Digital Experience',
      image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=900'
    },
    {
      name: 'Form & Function',
      category: 'Packaging',
      type: 'Product Packaging',
      image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900'
    }
  ];

  categories = ['All', 'Packaging', 'Branding', 'Website'];

  get filteredProjects() {
    if (this.selectedCategory === 'All') {
      return this.projects;
    }

    return this.projects.filter(
      project => project.category === this.selectedCategory
    );
  }

  selectCategory(category: string) {
    this.selectedCategory = category;
  }
}
